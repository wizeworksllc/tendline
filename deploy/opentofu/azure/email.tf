# Email (D-34): Azure Communication Services, covered by Microsoft's BAA with
# the rest of the subscription. The API and the worker send through it
# (EMAIL_DRIVER=acs). A message never carries client details (CLAUDE.md).
#
# Nonprod sends from an Azure-managed domain (DoNotReply@<id>.azurecomm.net):
# no DNS to set up, and low sending limits, which nonprod never reaches.
# Production sends from Tendline's own verified domain instead, before the
# pilot (release.md).

resource "azurerm_email_communication_service" "main" {
  name                = "acs-email-${local.suffix}"
  resource_group_name = data.azurerm_resource_group.main.name
  data_location       = "United States"
  tags                = local.tags
}

resource "azurerm_email_communication_service_domain" "managed" {
  name              = "AzureManagedDomain"
  email_service_id  = azurerm_email_communication_service.main.id
  domain_management = "AzureManaged"

  # No open or click tracking: nothing about who read what leaves the message.
  user_engagement_tracking_enabled = false
  tags                             = local.tags
}

resource "azurerm_communication_service" "main" {
  name                = "acs-${local.suffix}"
  resource_group_name = data.azurerm_resource_group.main.name
  data_location       = "United States"
  tags                = local.tags
}

resource "azurerm_communication_service_email_domain_association" "main" {
  communication_service_id = azurerm_communication_service.main.id
  email_service_domain_id  = azurerm_email_communication_service_domain.managed.id
}

# Each environment's own sending domain: donotreply@dev.tendline.app and so
# on. Azure checks the domain through DNS records (output email_dns_records)
# that a person adds at Cloudflare, then verifies with
# `az communication email domain initiate-verification` (README.md).
resource "azurerm_email_communication_service_domain" "own" {
  for_each          = var.email_domains
  name              = each.value
  email_service_id  = azurerm_email_communication_service.main.id
  domain_management = "CustomerManaged"

  user_engagement_tracking_enabled = false
  tags                             = local.tags
}

# Azure makes this sender with every new domain; OpenTofu took it over by import.
resource "azurerm_email_communication_service_domain_sender_username" "donotreply" {
  for_each                = var.email_domains
  name                    = "donotreply"
  email_service_domain_id = azurerm_email_communication_service_domain.own[each.key].id
  display_name            = "Tendline"
}

# Azure links a domain only after it is verified, so each environment joins
# email_domains_verified once its DNS records check out.
resource "azurerm_communication_service_email_domain_association" "own" {
  for_each                 = { for env, d in var.email_domains : env => d if contains(var.email_domains_verified, env) }
  communication_service_id = azurerm_communication_service.main.id
  email_service_domain_id  = azurerm_email_communication_service_domain.own[each.key].id
}
