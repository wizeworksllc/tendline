# OpenTofu: azure

Tendline on Azure: network, AKS cluster, reserved ingress IP, Postgres Flexible Server, Key Vault, file storage and generated secrets. One state per environment set (`nonprod`, `prod`), encrypted. Applied by the release pipeline; a plan that destroys or replaces anything stops for a person.

| File | Holds |
| --- | --- |
| `main.tf` | Names, tags, the resource group (read, not managed), network |
| `aks.tf` | The cluster and its identity |
| `data.tf` | Reserved IP, Postgres, Key Vault, file storage |
| `secrets.tf` | Generated passwords and keys, written into the vault |

Another cloud gets its own folder next to this one. The images and manifests do not change. See [Hosting](../../../docs/03-architecture/hosting.md).
