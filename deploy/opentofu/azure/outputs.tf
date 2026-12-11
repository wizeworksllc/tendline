output "cluster_name" {
  description = "For `az aks get-credentials` and the deploy."
  value       = azurerm_kubernetes_cluster.main.name
}

output "resource_group" {
  value = data.azurerm_resource_group.main.name
}

output "ingress_ip" {
  description = "Every Tendline hostname points here, DNS-only (not proxied)."
  value       = azurerm_public_ip.ingress.ip_address
}

output "ingress_ip_name" {
  description = "For the azure-pip-name annotation on Caddy's Service."
  value       = azurerm_public_ip.ingress.name
}

output "key_vault_name" {
  description = "The deploy reads each namespace's secrets from here."
  value       = azurerm_key_vault.main.name
}

output "postgres_fqdn" {
  description = "Private. Resolves only inside the cluster's network."
  value       = azurerm_postgresql_flexible_server.main.fqdn
}

output "storage_account" {
  value = azurerm_storage_account.files.name
}

output "oidc_issuer_url" {
  description = "For workload identity federation, when a pod signs in to Azure as itself."
  value       = azurerm_kubernetes_cluster.main.oidc_issuer_url
}

output "email_from" {
  description = "The address email is sent from (EMAIL_FROM)."
  value       = "DoNotReply@${azurerm_email_communication_service_domain.managed.mail_from_sender_domain}"
}

output "email_dns_records" {
  description = "The DNS records each sending domain needs at Cloudflare (DNS-only)."
  value = {
    for env, d in azurerm_email_communication_service_domain.own : d.name => {
      for kind, r in d.verification_records[0] : kind => {
        type  = r[0].type
        name  = r[0].name
        value = r[0].value
      } if length(r) > 0
    }
  }
}

output "registry" {
  description = "Where the release pushes images: <registry>/tendline-<app>:<commit>."
  value       = azurerm_container_registry.main.login_server
}
