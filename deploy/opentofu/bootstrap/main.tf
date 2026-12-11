# Bootstrap: applied by a person, once per environment set (nonprod, prod).
#
# Creates what the release pipeline cannot create for itself:
#   - the resource group Tendline's environment lives in,
#   - the storage account that holds OpenTofu state,
#   - the GitHub OIDC identity the pipelines sign in as,
#   - every role grant, scoped to Tendline's own resource groups only.
#
# The subscription may be shared with other WizeWorks products (nonprod is, for
# now: D-29). Nothing here is granted at subscription scope, so Tendline's
# pipeline cannot touch anything outside its own resource groups.
#
# State: local on the first apply, then moved into the storage account this
# creates. See README.md.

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

  github_on = var.github_subject_prefix != ""

  # The operator and the pipeline get the same rights on Tendline's groups.
  principals = merge(
    { operator = var.operator_object_id },
    local.github_on ? { pipeline = azuread_service_principal.gha[0].object_id } : {}
  )

  # Contributor creates the resources. Key Vault Secrets Officer at group scope
  # covers the vault the environment creates, so the first apply can write its
  # secrets without a second pass. Role Based Access Control Administrator lets
  # the environment grant the cluster's own identity Network Contributor on the
  # group (for the reserved ingress IP) and AcrPull on the registry. AKS RBAC Cluster Admin is how anyone
  # reaches the cluster: local accounts are off.
  workload_roles = [
    "Contributor",
    "Key Vault Secrets Officer",
    "Role Based Access Control Administrator",
    "Azure Kubernetes Service RBAC Cluster Admin",
    "Azure Kubernetes Service Cluster User Role",
  ]

  workload_grants = {
    for pair in setproduct(keys(local.principals), local.workload_roles) :
    "${pair[0]}/${pair[1]}" => { principal = local.principals[pair[0]], role = pair[1] }
  }

  # The only roles the environment may grant: Network Contributor (the cluster,
  # for the reserved IP) and AcrPull (the cluster's nodes, for the registry).
  network_contributor_id   = "4d97b98b-1d4f-4787-a291-c67834d212e7"
  acr_pull_id              = "7f951dda-4ed3-4680-a7ca-43fe172d538d"
  only_network_contributor = <<-EOT
    (
      (
        !(ActionMatches{'Microsoft.Authorization/roleAssignments/write'})
      )
      OR
      (
        @Request[Microsoft.Authorization/roleAssignments:RoleDefinitionId] ForAnyOfAnyValues:GuidEquals {${local.network_contributor_id}, ${local.acr_pull_id}}
      )
    )
    AND
    (
      (
        !(ActionMatches{'Microsoft.Authorization/roleAssignments/delete'})
      )
      OR
      (
        @Resource[Microsoft.Authorization/roleAssignments:RoleDefinitionId] ForAnyOfAnyValues:GuidEquals {${local.network_contributor_id}, ${local.acr_pull_id}}
      )
    )
  EOT

  tags = {
    product     = "tendline"
    environment = var.environment_set
    managed     = "opentofu"
    data        = var.environment_set == "prod" ? "client-data" : "synthetic-only"
  }
}

data "azurerm_client_config" "current" {}

# ---------------------------------------------------------------------------
# Resource groups. The workload group is created here, not by the environment,
# so a mistaken destroy of the environment can never take the group, and so the
# grants below have a scope to land on before the first release runs.
# ---------------------------------------------------------------------------
# Azure services the environment root uses that a new subscription has not
# turned on. Registering one needs rights on the whole subscription, which the
# pipeline does not have, so it is done here.
resource "azurerm_resource_provider_registration" "communication" {
  # Azure Communication Services: email (D-34).
  name = "Microsoft.Communication"
}

resource "azurerm_resource_group" "workload" {
  name     = "rg-${local.suffix}"
  location = var.location
  tags     = local.tags

  lifecycle {
    prevent_destroy = true
  }
}

resource "azurerm_resource_group" "tfstate" {
  name     = "rg-${local.suffix}-tfstate"
  location = var.location
  tags     = local.tags

  lifecycle {
    prevent_destroy = true
  }
}

# ---------------------------------------------------------------------------
# State storage. Entra sign-in only (no shared key), versioned, 30-day soft
# delete. State holds generated passwords, so OpenTofu also encrypts it before
# it is written (see ../azure/versions.tf).
# ---------------------------------------------------------------------------
resource "azurerm_storage_account" "tfstate" {
  name                     = "st${replace(local.suffix, "-", "")}tfs"
  resource_group_name      = azurerm_resource_group.tfstate.name
  location                 = azurerm_resource_group.tfstate.location
  account_tier             = "Standard"
  account_replication_type = "LRS"
  min_tls_version          = "TLS1_2"

  shared_access_key_enabled       = false
  default_to_oauth_authentication = true
  allow_nested_items_to_be_public = false

  blob_properties {
    versioning_enabled = true

    delete_retention_policy {
      days = 30
    }

    container_delete_retention_policy {
      days = 30
    }
  }

  tags = local.tags

  lifecycle {
    prevent_destroy = true
  }
}

resource "azurerm_storage_container" "tfstate" {
  name                  = "tfstate"
  storage_account_id    = azurerm_storage_account.tfstate.id
  container_access_type = "private"
}

resource "azurerm_role_assignment" "tfstate" {
  for_each             = local.principals
  scope                = azurerm_storage_account.tfstate.id
  role_definition_name = "Storage Blob Data Contributor"
  principal_id         = each.value
}

# ---------------------------------------------------------------------------
# The GitHub identity. Off until the repository exists on GitHub and its
# subject prefix has been read back (README.md, step 4). Never guess it.
# ---------------------------------------------------------------------------
resource "azuread_application" "gha" {
  count        = local.github_on ? 1 : 0
  display_name = "gha-${local.suffix}"
  owners       = [var.operator_object_id]
}

resource "azuread_service_principal" "gha" {
  count     = local.github_on ? 1 : 0
  client_id = azuread_application.gha[0].client_id
  owners    = [var.operator_object_id]
}

# One credential per GitHub Environment the pipeline deploys through. Nonprod
# also trusts main, which deploys dev. Prod trusts only its environment, which
# has required reviewers.
#
# NO pull-request credential, on purpose: a pull request can change the
# workflow it runs, so trusting it would hand this identity's rights to any
# branch. Pull requests run `tofu validate` and the code gates, which need no
# Azure sign-in; the release makes the plan just before it applies.
resource "azuread_application_federated_identity_credential" "gha" {
  for_each = local.github_on ? merge(
    var.environment_set == "nonprod" ? { main = "${var.github_subject_prefix}:ref:refs/heads/main" } : {},
    { for env in var.github_environments : "env-${env}" => "${var.github_subject_prefix}:environment:${env}" }
  ) : {}

  application_id = azuread_application.gha[0].id
  display_name   = "github-${each.key}"
  description    = "GitHub Actions on ${var.github_repository}: ${each.key}."
  audiences      = ["api://AzureADTokenExchange"]
  issuer         = "https://token.actions.githubusercontent.com"
  subject        = each.value
}

resource "azurerm_role_assignment" "workload" {
  for_each             = local.workload_grants
  scope                = azurerm_resource_group.workload.id
  role_definition_name = each.value.role
  principal_id         = each.value.principal

  # Role Based Access Control Administrator may hand out TWO roles here:
  # Network Contributor (the reserved IP) and AcrPull (the registry). Without
  # this condition it could grant Owner.
  condition_version = each.value.role == "Role Based Access Control Administrator" ? "2.0" : null
  condition         = each.value.role == "Role Based Access Control Administrator" ? local.only_network_contributor : null
}

# ---------------------------------------------------------------------------
# Budget. Here and not in the environment because it sits on the subscription
# (filtered to Tendline's groups, including the AKS node group where the VMs
# are billed), and only the person applying this holds rights there. Owners
# get an email at 80% of actual spend and when the month is forecast to pass
# the budget.
# ---------------------------------------------------------------------------
resource "azurerm_consumption_budget_subscription" "tendline" {
  name            = "budget-${local.suffix}"
  subscription_id = "/subscriptions/${var.subscription_id}"
  amount          = var.monthly_budget
  time_grain      = "Monthly"

  time_period {
    start_date = "2026-12-01T00:00:00Z"
  }

  filter {
    dimension {
      name = "ResourceGroupName"
      values = [
        azurerm_resource_group.workload.name,
        "${azurerm_resource_group.workload.name}-nodes",
        azurerm_resource_group.tfstate.name,
      ]
    }
  }

  notification {
    enabled        = true
    threshold      = 80
    operator       = "GreaterThan"
    threshold_type = "Actual"
    contact_roles  = ["Owner"]
  }

  notification {
    enabled        = true
    threshold      = 100
    operator       = "GreaterThan"
    threshold_type = "Forecasted"
    contact_roles  = ["Owner"]
  }
}
