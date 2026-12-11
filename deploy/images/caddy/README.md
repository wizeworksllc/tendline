# Caddy image

Stock Caddy rebuilt with [Coraza](https://coraza.io) and the OWASP Core Rule Set (D-30). Built by the release pipeline as `crtendlinenonprodcus.azurecr.io/tendline-caddy:<version>`; the routing table is not in the image, it is mounted from `deploy/k8s/platform`.

```bash
docker build -t tendline-caddy deploy/images/caddy
```
