# The cluster. Shaped after the WizeWorks cluster in wize-infrastructure, with
# three differences that come from Tendline holding client data:
#
#   - It patches itself (REL-15): patch versions and node images, in a weekly
#     window outside business hours. A single node surges to two for the
#     upgrade, so nothing waits on a person.
#   - Sign-in is Entra ID with Azure RBAC; local accounts are off. Every
#     kubectl session is a named person or the pipeline (HIPAA access control).
#   - NetworkPolicies are enforced (Cilium), so each namespace can default to
#     deny (hosting.md).

# The cluster's own identity, made first so it can be granted Network
# Contributor before the cluster needs it (the subnet, and the reserved IP in
# ingress.tf).
resource "azurerm_user_assigned_identity" "aks" {
  name                = "id-aks-${local.suffix}"
  location            = data.azurerm_resource_group.main.location
  resource_group_name = data.azurerm_resource_group.main.name
  tags                = local.tags
}

resource "azurerm_role_assignment" "aks_network" {
  scope                = data.azurerm_resource_group.main.id
  role_definition_name = "Network Contributor"
  principal_id         = azurerm_user_assigned_identity.aks.principal_id
}

resource "azurerm_kubernetes_cluster" "main" {
  name                = "aks-${local.suffix}"
  location            = data.azurerm_resource_group.main.location
  resource_group_name = data.azurerm_resource_group.main.name
  dns_prefix          = "aks-${local.suffix}"
  node_resource_group = "rg-${local.suffix}-nodes"
  sku_tier            = var.aks_sku_tier
  kubernetes_version  = var.kubernetes_version
  tags                = local.tags

  automatic_upgrade_channel = "patch"
  node_os_upgrade_channel   = "NodeImage"

  maintenance_window_auto_upgrade {
    frequency   = "Weekly"
    interval    = 1
    day_of_week = "Sunday"
    start_time  = "02:00"
    duration    = 4
    utc_offset  = var.maintenance_utc_offset
  }

  maintenance_window_node_os {
    frequency   = "Weekly"
    interval    = 1
    day_of_week = "Saturday"
    start_time  = "02:00"
    duration    = 4
    utc_offset  = var.maintenance_utc_offset
  }

  local_account_disabled = true

  azure_active_directory_role_based_access_control {
    azure_rbac_enabled = true
    tenant_id          = data.azurerm_client_config.current.tenant_id
  }

  # Lets a pod sign in to Azure as its own identity later (for example storage
  # without a key). Costs nothing while unused.
  oidc_issuer_enabled       = true
  workload_identity_enabled = true

  # Removes images no pod uses, so the node's disk does not fill with old
  # releases (the failure wize-infrastructure records under DiskPressure).
  image_cleaner_enabled        = true
  image_cleaner_interval_hours = 48

  # One pool that runs both the add-ons and the apps. Not tainted: on one node
  # there is nowhere else for the apps to go.
  default_node_pool {
    name       = "main"
    vm_size    = var.node_size
    node_count = var.node_count

    os_disk_type    = "Ephemeral"
    os_disk_size_gb = var.node_os_disk_gb

    # A size change rotates the pool through this name instead of replacing
    # the cluster.
    temporary_name_for_rotation = "maintmp"

    vnet_subnet_id = azurerm_subnet.aks.id
    max_pods       = 110

    upgrade_settings {
      # Upgrades add one node, move the pods, then remove the old one.
      max_surge = "1"
    }

    tags = local.tags
  }

  identity {
    type         = "UserAssigned"
    identity_ids = [azurerm_user_assigned_identity.aks.id]
  }

  network_profile {
    network_plugin      = "azure"
    network_plugin_mode = "overlay"
    network_data_plane  = "cilium"
    network_policy      = "cilium"
    pod_cidr            = "10.244.0.0/16"
    service_cidr        = "10.0.0.0/16"
    dns_service_ip      = "10.0.0.10"
    load_balancer_sku   = "standard"
    outbound_type       = "loadBalancer"
  }

  # No Azure Monitor or Container Insights: billed per GB, and telemetry goes
  # to WizeLens through the collector in deploy/k8s/platform.

  depends_on = [azurerm_role_assignment.aks_network]
}
