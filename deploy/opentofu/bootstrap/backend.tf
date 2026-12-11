# Copy to backend.tf after the first apply, then:
#   tofu init -backend-config=nonprod.backend.hcl -migrate-state
terraform {
  backend "azurerm" {
    use_azuread_auth = true
  }
}
