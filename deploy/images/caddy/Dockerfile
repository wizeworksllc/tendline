# Tendline's Caddy: the edge for every Tendline cluster (D-28), with the Coraza
# web application firewall and the OWASP Core Rule Set built in (D-30), and
# certificates kept in Postgres so every Caddy copy shares them (D-33).
# Coraza is a Caddy module, so Caddy is rebuilt with it; the stock image
# cannot load it. Bump both versions together and run the staging gates
# (REL-04): a new rule set can block a request that passed before.
ARG CADDY_VERSION=2.11.9

FROM caddy:${CADDY_VERSION}-builder AS build
ARG CORAZA_CADDY_VERSION=v2.6.2
# No releases yet, so pinned to a commit (2026-11-28, "Implement TryLock").
ARG POSTGRES_STORAGE_COMMIT=02e1e43cc15a4ebe753cc4177136c588d36c07b3
RUN xcaddy build \
    --with github.com/corazawaf/coraza-caddy/v2@${CORAZA_CADDY_VERSION} \
    --with github.com/dmarcwise/caddy-storage-postgresql@${POSTGRES_STORAGE_COMMIT}

FROM caddy:${CADDY_VERSION}-alpine
COPY --from=build /usr/bin/caddy /usr/bin/caddy
# The stock image lets caddy open ports below 1024 (a file capability). Ours
# listens on 8080 and 8443, and the cluster drops every capability with
# no-new-privileges, which refuses to start a binary that carries one.
RUN setcap -r /usr/bin/caddy
RUN caddy list-modules | grep -q '^http.handlers.waf$' \
 && caddy list-modules | grep -q '^caddy.storage.postgresql$'
