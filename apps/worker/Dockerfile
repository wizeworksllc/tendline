# syntax=docker/dockerfile:1.7
# The worker app's image: the timed jobs (notices and their emails) and course videos.
# Build from the repository root, so the workspace packages are in reach:
#
#   docker build -f apps/worker/Dockerfile -t tendline-worker .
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
    pnpm install --offline --frozen-lockfile --prod --filter "@tendline/worker..."
# Only the packages the app loads (scripts/runtime-deps.mjs), in the same layout.
RUN node scripts/runtime-deps.mjs apps/worker > /tmp/keep \
 && mkdir /out \
 && tar -cf - package.json pnpm-workspace.yaml packages apps/worker node_modules/.pnpm/node_modules $(cat /tmp/keep) \
  | tar -xf - -C /out

# Node runs the TypeScript sources itself, as it does in development.
FROM ${NODE_IMAGE}
ENV NODE_ENV=production
# LMS-06: makes course videos that play everywhere.
RUN apk add --no-cache ffmpeg
WORKDIR /app
COPY --from=build /out ./
USER node
CMD ["node", "apps/worker/src/main.ts"]
