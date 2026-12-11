# Generated credentials, written into the vault. The deploy reads them and
# writes each namespace's Secret (REL-10): DEV-* into tendline-dev, and so on.
#
# tendline_app_<env> is created by Tendline's own migration Job with the
# password below: NOSUPERUSER NOBYPASSRLS, CONNECT on its own database only.
# Row-level security is the tenancy boundary, so the app role must never be
# able to bypass it.

resource "random_password" "app" {
  for_each         = var.environments
  length           = 32
  special          = true
  override_special = "!#$%&*()-_=+[]{}<>:?"
}

# Alphanumeric only. Rotating it signs every user of that environment out.
resource "random_password" "auth_secret" {
  for_each = var.environments
  length   = 48
  special  = false
}

# The one password every synthetic person in dev signs in with (the dev seed,
# REL-11). Dev only: staging and production have no synthetic people.
# Letters and digits, so it is easy to type.
resource "random_password" "dev_staff" {
  count   = contains(var.environments, "dev") ? 1 : 0
  length  = 20
  special = false
}

# D-37: the dev WizeLens hub asks for this on every call: the services that
# send it traces, and the HUD (open /_wizelens/ on a dev address once and
# give it). Dev only.
resource "random_password" "dev_hud" {
  count   = contains(var.environments, "dev") ? 1 : 0
  length  = 40
  special = false
}

resource "random_password" "caddy" {
  length           = 32
  special          = true
  override_special = "!#$%&*()-_=+[]{}<>:?"
}

locals {
  server = azurerm_postgresql_flexible_server.main.fqdn

  env_secrets = merge([
    for env in var.environments : {
      "${upper(env)}-DATABASE-URL" = {
        value = "postgresql://tendline_app_${env}:${urlencode(random_password.app[env].result)}@${local.server}:5432/tendline_${env}?sslmode=require"
        type  = "connection string; the app role (NOBYPASSRLS)"
      }
      "${upper(env)}-DATABASE-ADMIN-URL" = {
        value = "postgresql://tendline_owner:${urlencode(random_password.owner.result)}@${local.server}:5432/tendline_${env}?sslmode=require"
        type  = "connection string; migrations and role creation only, never the running app"
      }
      "${upper(env)}-APP-DB-PASSWORD" = {
        value = random_password.app[env].result
        type  = "password; the migration Job sets it on tendline_app_${env}"
      }
      "${upper(env)}-BETTER-AUTH-SECRET" = {
        value = random_password.auth_secret[env].result
        type  = "key material; rotating it signs every ${env} user out"
      }
      "${upper(env)}-STORAGE-CONTAINER" = {
        value = azurerm_storage_container.env[env].name
        type  = "container name; not secret"
      }
    }
  ]...)

  dev_secrets = contains(var.environments, "dev") ? {
    "DEV-STAFF-PASSWORD" = {
      value = random_password.dev_staff[0].result
      type  = "password; every synthetic person in dev, and the synthetic console operators"
    }
    "DEV-HUD-TOKEN" = {
      value = random_password.dev_hud[0].result
      type  = "token; the dev WizeLens hub and its HUD (D-37)"
    }
  } : {}

  shared_secrets = {
    "ACS-CONNECTION-STRING" = {
      value = azurerm_communication_service.main.primary_connection_string
      type  = "connection string; Azure Communication Services, for email (D-34)"
    }
    "EMAIL-FROM" = {
      value = "DoNotReply@${azurerm_email_communication_service_domain.managed.mail_from_sender_domain}"
      type  = "sending address; not secret"
    }
    "CADDY-DATABASE-URL" = {
      # No password: the storage plugin logs this address, so Caddy gets the
      # password as PGPASSWORD from CADDY-DB-PASSWORD instead.
      value = "postgres://caddy@${local.server}:5432/caddy?sslmode=require&statement_timeout=30000"
      type  = "connection string without a password; Caddy's certificate store (D-33)"
    }
    "CADDY-DB-PASSWORD" = {
      value = random_password.caddy.result
      type  = "password; the caddy-db-role Job sets it on the caddy login, and Caddy reads it as PGPASSWORD"
    }
    "CADDY-DATABASE-ADMIN-URL" = {
      value = "postgresql://tendline_owner:${urlencode(random_password.owner.result)}@${local.server}:5432/caddy?sslmode=require"
      type  = "connection string; the caddy-db-role Job only"
    }
    "AZURE-STORAGE-ACCOUNT" = {
      value = azurerm_storage_account.files.name
      type  = "account name; not secret"
    }
    "AZURE-STORAGE-KEY" = {
      value = azurerm_storage_account.files.primary_access_key
      type  = "storage key; regenerating it in the portal makes this value stale"
    }
  }
}

resource "azurerm_key_vault_secret" "generated" {
  for_each = merge(local.env_secrets, local.shared_secrets, local.dev_secrets)

  name         = each.key
  value        = each.value.value
  key_vault_id = azurerm_key_vault.main.id
  content_type = each.value.type
  tags         = local.tags
}
