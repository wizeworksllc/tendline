# The reserved ingress address, the database, the vault and file storage.

# ---------------------------------------------------------------------------
# Reserved IP for Caddy. Reserved, not handed out by the Service, so the
# address survives the Service being deleted and recreated, and DNS never
# points at an address Azure has given to someone else. In Tendline's own
# group; the cluster's identity holds Network Contributor on it (aks.tf), and
# Caddy's Service names it with the azure-pip-name and
# azure-load-balancer-resource-group annotations.
# ---------------------------------------------------------------------------
resource "azurerm_public_ip" "ingress" {
  name                = "pip-ingress-${local.suffix}"
  location            = data.azurerm_resource_group.main.location
  resource_group_name = data.azurerm_resource_group.main.name
  allocation_method   = "Static"
  sku                 = "Standard"
  tags                = merge(local.tags, { purpose = "caddy ingress: every Tendline hostname resolves here" })

  lifecycle {
    prevent_destroy = true
  }
}

# ---------------------------------------------------------------------------
# Postgres. Private network access only: migrations run as a Job inside the
# cluster. One database per environment on this server.
# ---------------------------------------------------------------------------
resource "azurerm_private_dns_zone" "postgres" {
  name                = "${local.suffix}.private.postgres.database.azure.com"
  resource_group_name = data.azurerm_resource_group.main.name
  tags                = local.tags
}

resource "azurerm_private_dns_zone_virtual_network_link" "postgres" {
  name                  = "postgres"
  private_dns_zone_name = azurerm_private_dns_zone.postgres.name
  resource_group_name   = data.azurerm_resource_group.main.name
  virtual_network_id    = azurerm_virtual_network.main.id
  tags                  = local.tags
}

resource "random_password" "owner" {
  length           = 32
  special          = true
  override_special = "!#$%&*()-_=+[]{}<>:?"
}

resource "azurerm_postgresql_flexible_server" "main" {
  name                = "psql-${local.suffix}"
  location            = data.azurerm_resource_group.main.location
  resource_group_name = data.azurerm_resource_group.main.name

  version    = var.postgres_version
  sku_name   = var.postgres_sku
  storage_mb = var.postgres_storage_mb

  # The server admin: migrations and role creation only, never the running app.
  administrator_login    = "tendline_owner"
  administrator_password = random_password.owner.result

  delegated_subnet_id           = azurerm_subnet.postgres.id
  private_dns_zone_id           = azurerm_private_dns_zone.postgres.id
  public_network_access_enabled = false

  backup_retention_days        = var.postgres_backup_days
  geo_redundant_backup_enabled = var.postgres_geo_backup
  zone                         = "1"

  tags = local.tags

  depends_on = [azurerm_private_dns_zone_virtual_network_link.postgres]

  lifecycle {
    prevent_destroy = true
  }
}

# The two extensions the architecture allows. Without this allow-list,
# CREATE EXTENSION fails inside the migration Job.
resource "azurerm_postgresql_flexible_server_configuration" "extensions" {
  name      = "azure.extensions"
  server_id = azurerm_postgresql_flexible_server.main.id
  value     = "CITEXT,PGCRYPTO"
}

resource "azurerm_postgresql_flexible_server_database" "env" {
  for_each  = var.environments
  name      = "tendline_${each.key}"
  server_id = azurerm_postgresql_flexible_server.main.id
  collation = "en_US.utf8"
  charset   = "utf8"

  lifecycle {
    prevent_destroy = true
  }
}

# Caddy's certificates and locks, shared by every Caddy copy (D-33). One per
# cluster, not per environment. No client data. Its login, caddy, is made by
# the caddy-db-role Job (deploy/k8s/platform/jobs).
resource "azurerm_postgresql_flexible_server_database" "caddy" {
  name      = "caddy"
  server_id = azurerm_postgresql_flexible_server.main.id
  collation = "en_US.utf8"
  charset   = "utf8"
}

# ---------------------------------------------------------------------------
# Key Vault. RBAC only. The pipeline reads it from GitHub's runners, so its
# public endpoint stays on; every read needs an Entra identity with a role on
# Tendline's group (../bootstrap).
# ---------------------------------------------------------------------------
resource "azurerm_key_vault" "main" {
  name                = "kv-${local.suffix}"
  location            = data.azurerm_resource_group.main.location
  resource_group_name = data.azurerm_resource_group.main.name
  tenant_id           = data.azurerm_client_config.current.tenant_id
  sku_name            = "standard"
  tags                = local.tags

  rbac_authorization_enabled = true
  soft_delete_retention_days = var.key_vault_purge_protection ? 90 : 7
  purge_protection_enabled   = var.key_vault_purge_protection

  lifecycle {
    prevent_destroy = true
  }
}

# ---------------------------------------------------------------------------
# File storage. The browser never gets a link to a file: the API reads it and
# sends it on after the tenant and role checks (packages/adapters/storage). So
# the account accepts traffic only from the cluster's subnet, and has no CORS.
# Objects live under tenants/<tenant_id>/ in each environment's container.
# ---------------------------------------------------------------------------
resource "azurerm_storage_account" "files" {
  name                     = "st${replace(local.suffix, "-", "")}"
  resource_group_name      = data.azurerm_resource_group.main.name
  location                 = data.azurerm_resource_group.main.location
  account_tier             = "Standard"
  account_replication_type = var.environment_set == "prod" ? "GRS" : "LRS"
  account_kind             = "StorageV2"
  access_tier              = "Hot"
  tags                     = local.tags

  min_tls_version                 = "TLS1_2"
  https_traffic_only_enabled      = true
  allow_nested_items_to_be_public = false

  # The API signs requests with the account key until it signs in as a
  # workload identity.
  shared_access_key_enabled = true

  network_rules {
    default_action             = "Deny"
    bypass                     = ["AzureServices"]
    virtual_network_subnet_ids = [azurerm_subnet.aks.id]
  }

  blob_properties {
    versioning_enabled = true

    delete_retention_policy {
      days = var.environment_set == "prod" ? 35 : 7
    }

    container_delete_retention_policy {
      days = var.environment_set == "prod" ? 35 : 7
    }
  }

  lifecycle {
    prevent_destroy = true
  }
}

resource "azurerm_storage_container" "env" {
  for_each              = var.environments
  name                  = "tendline-${each.key}"
  storage_account_id    = azurerm_storage_account.files.id
  container_access_type = "private"
}
