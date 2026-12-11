FROM oven/bun:1-alpine AS deps
WORKDIR /app

COPY package.json bun.lock tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/package.json
COPY apps/api/package.json apps/api/package.json
COPY apps/mcp/package.json apps/mcp/package.json
COPY apps/web/package.json apps/web/package.json

RUN bun install --frozen-lockfile

FROM oven/bun:1-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/package.json ./package.json
COPY --from=deps /app/tsconfig.base.json ./tsconfig.base.json

COPY packages/shared ./packages/shared
COPY apps/mcp ./apps/mcp

RUN mkdir -p /app/packages/shared/node_modules /app/apps/mcp/node_modules
COPY --from=deps /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=deps /app/apps/mcp/node_modules ./apps/mcp/node_modules

WORKDIR /app/apps/mcp
EXPOSE 3001

CMD ["bun", "src/index.ts"]
