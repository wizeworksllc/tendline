variable "subscription_id" {
  description = "The subscription the environment set lives in. Nonprod shares the WizeWorks subscription for now (D-29); prod gets its own."
  type        = string
}

variable "state_passphrase" {
  description = "Encrypts state and plans (versions.tf). At least 16 characters. The GitHub secret TOFU_STATE_PASSPHRASE."
  type        = string
  sensitive   = true

  validation {
    condition     = length(var.state_passphrase) >= 16
    error_message = "state_passphrase is at least 16 characters."
  }
}

variable "environment_set" {
  description = "`nonprod` or `prod`. Must match the bootstrap that made the resource group."
  type        = string

  validation {
    condition     = contains(["nonprod", "prod"], var.environment_set)
    error_message = "environment_set is nonprod or prod."
  }
}

variable "location" {
  description = "Azure region. Same as the bootstrap."
  type        = string
  default     = "centralus"
}

variable "environments" {
  description = "Namespaces on this cluster, each with its own database, app role, storage container and secrets. Nonprod: dev and staging. Prod: prod."
  type        = set(string)

  validation {
    condition     = alltrue([for e in var.environments : contains(["dev", "staging", "prod"], e)])
    error_message = "Environments are dev, staging or prod."
  }
}

variable "address_space" {
  description = "The VNet. A /16 that overlaps no other WizeWorks network, so the two can be peered later if ever needed. Nonprod 10.40.0.0/16, prod 10.41.0.0/16."
  type        = string
}

# ---------------------------------------------------------------------------
# Cluster
# ---------------------------------------------------------------------------
variable "aks_sku_tier" {
  description = "`Free` (no control-plane SLA, no charge) for nonprod; `Standard` (uptime SLA, about $73 a month) for prod."
  type        = string

  validation {
    condition     = contains(["Free", "Standard"], var.aks_sku_tier)
    error_message = "aks_sku_tier is Free or Standard."
  }
}

variable "kubernetes_version" {
  description = "Minor version to run, for example \"1.34\". Null takes the AKS default. Patch versions are applied automatically; a minor upgrade is a change here that goes through the release (REL-15)."
  type        = string
  default     = null
}

variable "node_size" {
  description = <<-EOT
    The node VM. Nonprod starts on Standard_D2ads_v7 (2 vCPU, 8 GiB, about
    $83 a month). Grow it to Standard_D4ads_v7 (16 GiB) when pod requests pass
    80% of the node's memory. Not burstable: a cold start of every pod at once
    runs out of CPU credits. Change node_os_disk_gb with it.
  EOT
  type        = string
}

variable "node_count" {
  description = "Nodes. One for nonprod; two for prod, so a node upgrade or failure does not take the platform down. No autoscaler: growing is a deliberate change."
  type        = number
}

variable "node_os_disk_gb" {
  description = "Ephemeral OS disk, sized to the VM's whole local disk: 110 for D2ads_v7, 220 for D4ads_v7. More than the size offers fails the pool; less strands the rest."
  type        = number
}

variable "maintenance_utc_offset" {
  description = "Offset for the maintenance windows. Pacific standard time: the windows sit outside T&K's business hours."
  type        = string
  default     = "-08:00"
}

# ---------------------------------------------------------------------------
# Database
# ---------------------------------------------------------------------------
variable "postgres_version" {
  description = "PostgreSQL major version. 18 is the platform standard; 16 is the minimum the code supports."
  type        = string
  default     = "18"
}

variable "postgres_sku" {
  description = "Server size. Nonprod: B_Standard_B1ms (1 vCore, 2 GiB, about $13 a month). Prod: sized from staging's load before the pilot."
  type        = string
}

variable "postgres_storage_mb" {
  description = "Storage. 32 GiB is the smallest tier."
  type        = number
}

variable "postgres_backup_days" {
  description = "Point-in-time restore window. 7 for nonprod; 35 for prod (Operations)."
  type        = number
}

variable "postgres_geo_backup" {
  description = "Geo-redundant backups. Off for nonprod; on for prod (Operations)."
  type        = bool
}

# ---------------------------------------------------------------------------
# Vault
# ---------------------------------------------------------------------------
variable "key_vault_purge_protection" {
  description = "On for prod: a deleted vault cannot be purged before its retention ends. Off for nonprod so a rebuild can reuse the name."
  type        = bool
}

variable "email_domains" {
  description = "Each environment's sending domain, verified in Azure Communication Services through DNS records at Cloudflare. Mail goes from donotreply@<domain>."
  type        = map(string)
}

variable "email_domains_verified" {
  description = "The environments whose sending domain Azure has verified. Only these are linked for sending."
  type        = set(string)
  default     = []
}
