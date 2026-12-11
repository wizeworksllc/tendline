# OpenTofu

Status: **Draft**. Decided in D-28 (Tendline's own cluster) and D-29 (where nonprod lives).

Everything Tendline runs on in Azure, in two roots:

| Root | Applied by | Holds |
| --- | --- | --- |
| `bootstrap/` | A person with Owner on the subscription, once per environment set | The resource group, OpenTofu state storage, the GitHub OIDC identity, every role grant (scoped to Tendline's groups only), and the cost budget |
| `azure/` | The release pipeline (REL-01) | Network, AKS cluster, reserved ingress IP, Postgres, Key Vault, file storage, generated secrets |

An environment set is `nonprod` (dev and staging on one cluster) or `prod`. Each has its own `<set>.tfvars` and `<set>.backend.hcl`, its own state, and (for prod) its own subscription. Only `nonprod` exists so far.

OpenTofu, not Terraform: the same language and the same `azurerm` provider, under an open-source licence that any future owner can use without question, and it encrypts state before writing it (`azure/versions.tf`). State holds the database passwords and the storage key.

## Status

Nonprod applied Dec 10, 2026: the bootstrap and the environment (34 resources; a fresh plan shows no changes). Both states are in `sttendlinenonprodcustfs`. The environment's state is encrypted; its passphrase is the secret `TOFU-STATE-PASSPHRASE` in `kv-tendline-nonprod-cus`. Keep a copy in the password manager too: if the vault were lost, the state could not be read.

## Running it

Signed in with `az login` to the subscription, with the state passphrase in the environment:

```bash
export TF_VAR_state_passphrase="$(az keyvault secret show --vault-name kv-tendline-nonprod-cus -n TOFU-STATE-PASSPHRASE --query value -o tsv)"
cd deploy/opentofu/azure
tofu init -backend-config=nonprod.backend.hcl
tofu plan -var-file=nonprod.tfvars -var "subscription_id=$(az account show --query id -o tsv)"
```

The bootstrap is the same, with `-var "operator_object_id=$(az ad signed-in-user show --query id -o tsv)"` and no passphrase.

## A new environment set (prod)

The bootstrap makes the storage its own state goes into, so its first apply is local:

1. Write `bootstrap/prod.tfvars`, `bootstrap/prod.backend.hcl`, `azure/prod.tfvars` and `azure/prod.backend.hcl` (copy the nonprod files; prod uses `10.41.0.0/16`, `Standard` tier, two nodes, 35-day backups, geo backups and purge protection on).
2. In `bootstrap/`, move `backend.tf` aside, run `tofu init` and `tofu apply -var-file=prod.tfvars ...`, put `backend.tf` back, then `tofu init -backend-config=prod.backend.hcl -migrate-state -reconfigure` and delete the local `terraform.tfstate*`.
3. Pick a new state passphrase for prod and keep it in the password manager. Then apply `azure/` with `prod.tfvars`.

If a create fails halfway, OpenTofu marks the resource as tainted and plans to replace it, which `prevent_destroy` refuses. Check the resource in the portal; if it is whole, `tofu untaint <address>` and apply again.

## Email sending domains

Each environment sends from its own domain (`email_domains` in the tfvars). A new domain is not used until Azure has verified it:

1. Apply. Then `tofu output email_dns_records` lists the records for each domain.
2. Add them at Cloudflare as **DNS-only** records. Names are relative to `tendline.app`: the domain's TXT records go on `dev`, the DKIM CNAMEs on `selector1-azurecomm-prod-net._domainkey.dev` and `selector2-azurecomm-prod-net._domainkey.dev`.
   Also add a DMARC record: TXT on `_dmarc.dev`, value `v=DMARC1; p=none`. Azure does not check it, but large mailboxes such as Gmail trust a domain more with one.
3. Ask Azure to check them. The CLI's `communication` extension does not install on every machine, so this calls the API directly:

   ```bash
   SUB=$(az account show --query id -o tsv)
   D="https://management.azure.com/subscriptions/$SUB/resourceGroups/rg-tendline-nonprod-cus/providers/Microsoft.Communication/emailServices/acs-email-tendline-nonprod-cus/domains/dev.tendline.app"
   for t in Domain SPF DKIM DKIM2; do
     az rest --method post --url "$D/initiateVerification?api-version=2023-04-01" --body "{\"verificationType\":\"$t\"}"
   done
   az rest --method get --url "$D?api-version=2023-04-01" --query properties.verificationStates
   ```

   In Git Bash, put `MSYS_NO_PATHCONV=1` before `az rest`.
4. When the domain shows as verified, add the environment to `email_domains_verified` and apply. That links the domain for sending.

## When the GitHub repository exists

1. Read the repository's subject prefix: `gh api repos/wizeworksllc/tendline/actions/oidc/customization/sub`. Done for nonprod: `repo:wizeworksllc@350084568/tendline@1492304692`.
2. Put it in `bootstrap/nonprod.tfvars` as `github_subject_prefix` and apply the bootstrap again. Done Dec 11, 2026.
3. Run the `gh variable set` lines from `tofu output github_setup` (in `bootstrap/`).
4. Copy the state passphrase from the vault into GitHub, without showing it:

   ```bash
   az keyvault secret show --vault-name kv-tendline-nonprod-cus -n TOFU-STATE-PASSPHRASE --query value -o tsv | tr -d '\r\n' | gh secret set TOFU_STATE_PASSPHRASE -R wizeworksllc/tendline
   ```

   In PowerShell:

   ```powershell
   $p = (az keyvault secret show --vault-name kv-tendline-nonprod-cus -n TOFU-STATE-PASSPHRASE --query value -o tsv).Trim(); gh secret set TOFU_STATE_PASSPHRASE -R wizeworksllc/tendline -b $p; Remove-Variable p
   ```

5. Create the environments: `gh api -X PUT repos/wizeworksllc/tendline/environments/dev` and the same for `staging`. In the repository settings, limit `staging` to `v*` tags and `main`. Production's `prod` environment gets required reviewers (REL-05).

From then on the release pipeline applies `azure/`. A plan that would destroy or replace anything stops for a person (REL-01).

## Reaching the cluster

Local accounts are off; sign-in is Entra ID. Install `kubelogin` once (`az aks install-cli`), then:

```bash
az aks get-credentials -g rg-tendline-nonprod-cus -n aks-tendline-nonprod-cus
kubelogin convert-kubeconfig -l azurecli
```
