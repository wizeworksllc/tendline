# syntax=docker/dockerfile:1.7
# The WizeLens hub for the dev HUD (D-37): one store for the traces of every
# dev service, which the HUD on each dev page reads. Dev only; staging and
# production never run it.
#
#   docker build -t tendline-wizelens-hub deploy/images/wizelens-hub
#
# Keeps traces in memory only (WIZELENS_HUB_DATA=memory), so the root
# filesystem stays read-only, and makes no calls out (no uptime checks, no
# package checks). The token comes from the Secret hud-secrets.
ARG NODE_IMAGE=node:24.16.0-alpine

FROM ${NODE_IMAGE} AS build
WORKDIR /hub
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

FROM ${NODE_IMAGE}
ENV NODE_ENV=production \
    WIZELENS_HUB_HOST=0.0.0.0 \
    WIZELENS_HUB_PORT=5960 \
    WIZELENS_HUB_DATA=memory \
    WIZELENS_HUB_RETENTION=24h \
    WIZELENS_HUB_MAX_TRACES=20000 \
    WIZELENS_HUB_UPTIME=0 \
    WIZELENS_HUB_OSV=0
WORKDIR /hub
COPY --from=build /hub/node_modules ./node_modules
USER node
EXPOSE 5960
CMD ["node", "node_modules/@wizeworks/lens-hub/dist/cli.js"]
