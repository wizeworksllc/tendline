# ---------------------------------------------------------------------------
# Image registry (REL-02). The release pushes each app's image here once per
# commit on main; dev, staging and production deploy it by digest. The
# cluster's nodes pull with their own identity (AcrPull), so no registry
# password exists anywhere. The admin account stays off.
# ---------------------------------------------------------------------------
resource "azurerm_container_registry" "main" {
  name                = "cr${replace(local.suffix, "-", "")}"
  resource_group_name = data.azurerm_resource_group.main.name
  location            = data.azurerm_resource_group.main.location
  sku                 = "Basic"
  admin_enabled       = false

  tags = local.tags
}

resource "azurerm_role_assignment" "aks_acr_pull" {
  scope                = azurerm_container_registry.main.id
  role_definition_name = "AcrPull"
  principal_id         = azurerm_kubernetes_cluster.main.kubelet_identity[0].object_id
}
