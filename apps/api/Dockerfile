# syntax=docker/dockerfile:1.7
# The api app's image: the API. The migration Job runs the same image
# with `node packages/db/src/cli.ts`.
# Build from the repository root, so the workspace packages are in reach:
#
#   docker build -f apps/api/Dockerfile -t tendline-api .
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
    pnpm install --offline --frozen-lockfile --prod --filter "@tendline/api..."
# Only the packages the app loads (scripts/runtime-deps.mjs), in the same layout.
RUN node scripts/runtime-deps.mjs apps/api > /tmp/keep \
 && mkdir /out \
 && tar -cf - package.json pnpm-workspace.yaml packages apps/api tenants node_modules/.pnpm/node_modules $(cat /tmp/keep) \
  | tar -xf - -C /out

# Node runs the TypeScript sources itself, as it does in development.
FROM ${NODE_IMAGE}
# D-124: Better Auth sends no usage reports.
ENV NODE_ENV=production \
    BETTER_AUTH_TELEMETRY=0 \
    API_HOST=0.0.0.0 \
    API_PORT=4000 \
    INTERNAL_PORT=4001
WORKDIR /app
COPY --from=build /out ./
USER node
EXPOSE 4000 4001
CMD ["node", "apps/api/src/server.ts"]
