terraform {
  required_version = ">= 1.10.0"

  # No backend block on the first apply: state starts local. Step 3 of
  # README.md moves it into the account this creates, with
  # `tofu init -backend-config=<set>.backend.hcl -migrate-state` after
  # copying backend.tf.example to backend.tf.

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.14"
    }
    azuread = {
      source  = "hashicorp/azuread"
      version = "~> 3.0"
    }
  }
}

provider "azurerm" {
  features {}
  subscription_id = var.subscription_id

  # Storage data calls sign in with Entra ID, not the account key: the state
  # account has shared keys turned off.
  storage_use_azuread = true
}

provider "azuread" {}
