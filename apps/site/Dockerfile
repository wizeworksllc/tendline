# syntax=docker/dockerfile:1.7
# The site app's image: each agency's public website and card pages (Next.js).
# Build from the repository root, so the workspace packages are in reach:
#
#   docker build -f apps/site/Dockerfile -t tendline-site .
#
# One image for every environment (REL-02): nothing environment-specific is
# read at build time. Runs as the image's non-root user `node` (uid 1000).
ARG NODE_IMAGE=node:24.24.0-alpine

# Dependencies come from the lockfile alone, so this layer is reused until the
# lockfile changes.
FROM ${NODE_IMAGE} AS build
ENV CI=1 \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    npm_config_store_dir=/pnpm/store \
    NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@12.31.0 --activate
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=tendline-pnpm,target=/pnpm/store pnpm fetch
COPY . .
RUN --mount=type=cache,id=tendline-pnpm,target=/pnpm/store \
    pnpm install --offline --frozen-lockfile --filter "@tendline/site..."
# REL-02: the commit this image is built from (the release passes it). Next marks
# the page and its files with it, so a page left open reloads after a release
# instead of calling code the new server no longer has. Empty for a local build.
ARG NEXT_DEPLOYMENT_ID=""
RUN pnpm --filter @tendline/site build

# Next's standalone output: its server and only the files that server needs.
FROM ${NODE_IMAGE}
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
WORKDIR /app
COPY --from=build /repo/apps/site/.next/standalone ./
COPY --from=build /repo/apps/site/.next/static ./apps/site/.next/static
COPY --from=build /repo/apps/site/public ./apps/site/public
USER node
EXPOSE 3000
# The pod mounts an empty, writable folder at /app/apps/site/.next/cache;
# everything else is read-only.
CMD ["node", "apps/site/server.js"]
