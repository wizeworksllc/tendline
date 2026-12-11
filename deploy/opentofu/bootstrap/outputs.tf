output "resource_group" {
  description = "Where the environment's resources go. ../azure reads it by name."
  value       = azurerm_resource_group.workload.name
}

output "state_storage_account" {
  description = "Holds OpenTofu state for this environment set."
  value       = azurerm_storage_account.tfstate.name
}

output "github_setup" {
  description = "Run these in the Tendline repository once the identity exists. Public identifiers, not secrets."
  value = local.github_on ? [
    "gh variable set AZURE_CLIENT_ID       -R ${var.github_repository} -b '${azuread_application.gha[0].client_id}'",
    "gh variable set AZURE_TENANT_ID       -R ${var.github_repository} -b '${data.azurerm_client_config.current.tenant_id}'",
    "gh variable set AZURE_SUBSCRIPTION_ID -R ${var.github_repository} -b '${var.subscription_id}'",
  ] : []
}
