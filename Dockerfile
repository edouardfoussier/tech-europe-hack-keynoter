# syntax=docker/dockerfile:1.7
FROM oven/bun:1.3-debian AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile

FROM oven/bun:1.3-debian AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN bun run build

FROM oven/bun:1.3-debian AS run
WORKDIR /app
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    REMOTION_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium \
    PLAYWRIGHT_CHROMIUM_PATH=/usr/bin/chromium

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        git \
        chromium \
        ffmpeg \
        fonts-liberation \
        ca-certificates \
        curl \
        # Playwright chromium runtime deps (most overlap with `chromium`,
        # these cover the gaps when running with `--no-sandbox`).
        libnss3 \
        libnspr4 \
        libatk1.0-0 \
        libatk-bridge2.0-0 \
        libcups2 \
        libdrm2 \
        libxkbcommon0 \
        libatspi2.0-0 \
        libxcomposite1 \
        libxdamage1 \
        libxfixes3 \
        libxrandr2 \
        libgbm1 \
        libasound2 \
    && rm -rf /var/lib/apt/lists/*

# Extra package managers for repos that bundle pnpm/yarn lockfiles. Bun is
# already in the base image. ~30MB.
RUN bun add -g pnpm@9 yarn@1

# Remotion Agent Skills — markdown best-practices that we hand to Codex via
# the SDK's additionalDirectories. Pulled with a sparse clone (~150 KB).
RUN git clone --depth 1 --filter=blob:none --sparse \
        https://github.com/remotion-dev/remotion.git /tmp/remotion \
    && (cd /tmp/remotion && git sparse-checkout set packages/skills/skills) \
    && mkdir -p /app/codex-skills \
    && mv /tmp/remotion/packages/skills/skills/* /app/codex-skills/ \
    && rm -rf /tmp/remotion

# node_modules in its own layer — only rebuilt when bun.lock changes.
COPY --from=deps /app/node_modules ./node_modules

# Per-commit: just the build output + the few files Next needs at runtime.
COPY --from=build /app/.next ./.next
COPY --from=build /app/drizzle ./drizzle
COPY --from=build /app/remotion ./remotion
COPY --from=build /app/public ./public
COPY --from=build /app/remotion.config.ts /app/package.json /app/bun.lock /app/next.config.ts /app/drizzle.config.ts /app/tsconfig.json ./

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD curl -f http://127.0.0.1:3000/ || exit 1

CMD ["sh", "-c", "bunx drizzle-kit migrate && bun next start -H 0.0.0.0 -p 3000"]
