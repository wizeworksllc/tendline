terraform {
  required_version = ">= 1.10.0"

  # Partial config: the rest comes from <set>.backend.hcl, so nonprod and prod
  # keep separate state in separate accounts.
  backend "azurerm" {
    use_azuread_auth = true
  }

  # State and plans hold generated passwords and the storage key, so OpenTofu
  # encrypts them before they leave the runner. The passphrase is the GitHub
  # secret TOFU_STATE_PASSPHRASE, with a copy in the operator's password
  # manager. Lose both and the state cannot be read: the resources still exist,
  # but would have to be imported again.
  encryption {
    key_provider "pbkdf2" "state" {
      passphrase = var.state_passphrase
    }

    method "aes_gcm" "state" {
      keys = key_provider.pbkdf2.state
    }

    state {
      method   = method.aes_gcm.state
      enforced = true
    }

    plan {
      method   = method.aes_gcm.state
      enforced = true
    }
  }

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.14"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}

provider "azurerm" {
  features {
    key_vault {
      # A destroy must never purge a vault: soft delete is the way back.
      purge_soft_delete_on_destroy = false
    }
  }
  subscription_id = var.subscription_id

  # Storage data calls sign in with Entra ID, not the account key: the state
  # account has shared keys turned off.
  storage_use_azuread = true

  # The pipeline holds rights on Tendline's resource groups only, not the
  # subscription, so it cannot register resource providers. They are
  # registered once by a person (README.md).
  resource_provider_registrations = "none"
}
