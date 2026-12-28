FROM node:26-alpine AS base
# pnpm 12 is a native binary that corepack can't run, so install it with npm
RUN npm install -g pnpm@12.31.0

# 1. Install dependencies only when needed
FROM base AS deps
# Check https://github.com/nodejs/docker-node/tree/b4117f9333da4138b03a546ec926ef50a31506c3#nodealpine to understand why libc6-compat might be needed.
RUN apk add --no-cache libc6-compat

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# 2. Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# next.config switches to the standalone output when this is set
ENV NEXT_OUTPUT=standalone
ENV NEXT_TELEMETRY_DISABLED=1

# NEXT_PUBLIC_* values are inlined into the client bundle at build time,
# so they must be passed as build args (Dokploy: "Build-time Arguments")
ARG NEXT_PUBLIC_JUKI_SERVICE_V2_URL
ARG NEXT_PUBLIC_JUKI_TOKEN_NAME
ENV NEXT_PUBLIC_JUKI_SERVICE_V2_URL=$NEXT_PUBLIC_JUKI_SERVICE_V2_URL \
    NEXT_PUBLIC_JUKI_TOKEN_NAME=$NEXT_PUBLIC_JUKI_TOKEN_NAME

RUN pnpm run build

# 3. Production image, copy all the files and run next
FROM node:26-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup -g 1001 -S nodejs
RUN adduser -S nextjs -u 1001

COPY --from=builder /app/public ./public

# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/app/api-reference/config/next-config-js/output
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME=0.0.0.0

CMD ["node", "server.js"]
