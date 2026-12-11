variable "subscription_id" {
  description = "The subscription Tendline's environment set lives in. Nonprod shares the WizeWorks subscription for now (D-29); prod gets its own."
  type        = string
}

variable "environment_set" {
  description = "`nonprod` (dev and staging namespaces on one cluster) or `prod`."
  type        = string

  validation {
    condition     = contains(["nonprod", "prod"], var.environment_set)
    error_message = "environment_set is nonprod or prod."
  }
}

variable "location" {
  description = "Azure region. Postgres must be offered in it, and the node size must be in stock (see wize-infrastructure's location note)."
  type        = string
  default     = "centralus"
}

variable "operator_object_id" {
  description = "Entra object id of the person applying this: `az ad signed-in-user show --query id -o tsv`. Gets the same rights as the pipeline."
  type        = string
}

variable "github_repository" {
  description = "`owner/repo` whose Actions may sign in as the pipeline identity."
  type        = string
  default     = "wizeworksllc/tendline"

  validation {
    condition     = can(regex("^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$", var.github_repository))
    error_message = "github_repository is in owner/repo form."
  }
}

variable "github_subject_prefix" {
  description = <<-EOT
    The repository's OIDC subject prefix, pasted verbatim with no trailing
    colon: `gh api repos/<owner>/<repo>/actions/oidc/customization/sub`.
    Empty until the repository exists; while empty, no GitHub identity is made.
  EOT
  type        = string
  default     = ""

  validation {
    condition     = var.github_subject_prefix == "" || (startswith(var.github_subject_prefix, "repo:") && !endswith(var.github_subject_prefix, ":"))
    error_message = "Paste the prefix verbatim: it starts with `repo:` and has no trailing colon."
  }
}

variable "github_environments" {
  description = "GitHub Environments the pipeline deploys through. One federated credential each."
  type        = set(string)
}

variable "monthly_budget" {
  description = "Monthly budget in USD across Tendline's resource groups. Nonprod is estimated at about $121 (hosting.md)."
  type        = number
}
