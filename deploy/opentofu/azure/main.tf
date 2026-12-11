# Tendline on Azure: one environment set (nonprod or prod) per state.
#
#   nonprod  one cluster, namespaces tendline-dev and tendline-staging,
#            synthetic data only (D-28, D-29)
#   prod     its own subscription, cluster, server, vault and storage
#
# The resource group, state storage, pipeline identity and every grant the
# pipeline holds come from ../bootstrap, applied by a person. This root only
# creates resources inside that group, so the pipeline that applies it never
# needs rights outside it.
#
# Workloads (Deployments, Caddy, NetworkPolicies) are not here: they are
# Kustomize in deploy/k8s, applied after this by the same release.

locals {
  location_short = {
    centralus = "cus"
    eastus    = "eus"
    eastus2   = "eus2"
    westus2   = "wus2"
    westus3   = "wus3"
  }
  loc    = local.location_short[var.location]
  suffix = "tendline-${var.environment_set}-${local.loc}"

  # Carved from address_space:
  #   .0.0/22   nodes (overlay networking: pod IPs do not use VNet addresses)
  #   .4.0/28   Postgres, delegated
  aks_subnet      = cidrsubnet(var.address_space, 6, 0)
  postgres_subnet = cidrsubnet(var.address_space, 12, 64)

  tags = {
    product     = "tendline"
    environment = var.environment_set
    managed     = "opentofu"
    data        = var.environment_set == "prod" ? "client-data" : "synthetic-only"
  }
}

data "azurerm_client_config" "current" {}

# Made by ../bootstrap. Read, never managed here, so no apply of this root can
# delete it.
data "azurerm_resource_group" "main" {
  name = "rg-${local.suffix}"
}

# ---------------------------------------------------------------------------
# Network
# ---------------------------------------------------------------------------
resource "azurerm_virtual_network" "main" {
  name                = "vnet-${local.suffix}"
  location            = data.azurerm_resource_group.main.location
  resource_group_name = data.azurerm_resource_group.main.name
  address_space       = [var.address_space]
  tags                = local.tags
}

resource "azurerm_subnet" "aks" {
  name                 = "snet-aks"
  resource_group_name  = data.azurerm_resource_group.main.name
  virtual_network_name = azurerm_virtual_network.main.name
  address_prefixes     = [local.aks_subnet]

  # Storage accepts traffic only from this subnet (storage.tf).
  service_endpoints = ["Microsoft.Storage"]
}

resource "azurerm_subnet" "postgres" {
  name                 = "snet-psql"
  resource_group_name  = data.azurerm_resource_group.main.name
  virtual_network_name = azurerm_virtual_network.main.name
  address_prefixes     = [local.postgres_subnet]

  # Azure adds this itself when the server is placed; declared so a plan does
  # not try to remove it.
  service_endpoints = ["Microsoft.Storage"]

  delegation {
    name = "postgres"
    service_delegation {
      name    = "Microsoft.DBforPostgreSQL/flexibleServers"
      actions = ["Microsoft.Network/virtualNetworks/subnets/join/action"]
    }
  }
}
