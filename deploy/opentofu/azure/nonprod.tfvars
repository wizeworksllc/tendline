# subscription_id and state_passphrase come from the pipeline (or the command
# line), so neither is committed.
environment_set = "nonprod"
location        = "centralus"
environments    = ["dev", "staging"]

address_space = "10.40.0.0/16"

aks_sku_tier    = "Free"
node_size       = "Standard_D2ads_v7"
node_count      = 1
node_os_disk_gb = 110

postgres_sku               = "B_Standard_B1ms"
postgres_storage_mb        = 32768
postgres_backup_days       = 7
postgres_geo_backup        = false
key_vault_purge_protection = false


# Sending domains (D-34). Their DNS records are in Cloudflare; see email.tf.
email_domains = {
  dev     = "dev.tendline.app"
  staging = "staging.tendline.app"
}

# Domains Azure has verified (README.md, "Email sending domains"). Dec 10, 2026.
email_domains_verified = ["dev", "staging"]
