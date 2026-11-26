FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/compiler-core/package.json packages/compiler-core/
COPY packages/rule-packs/package.json packages/rule-packs/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
COPY staff-console/package.json staff-console/

RUN npm ci

COPY packages packages
COPY backend backend

RUN npm run build --workspace=@isohaccp/compiler-core \
 && npm run build --workspace=@isohaccp/rule-packs \
 && npm run build --workspace=@isohaccp/backend \
 && npm prune --omit=dev

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
ENV HOST=0.0.0.0

RUN addgroup -S isohaccp && adduser -S isohaccp -G isohaccp

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/compiler-core/package.json ./packages/compiler-core/
COPY --from=builder /app/packages/compiler-core/dist ./packages/compiler-core/dist
COPY --from=builder /app/packages/rule-packs/package.json ./packages/rule-packs/
COPY --from=builder /app/packages/rule-packs/dist ./packages/rule-packs/dist
COPY --from=builder /app/backend/package.json ./backend/
COPY --from=builder /app/backend/dist ./backend/dist
COPY --from=builder /app/backend/migrations ./backend/migrations

RUN mkdir -p /app/data/customer-pglite /app/data/staff-pglite /app/data/artifacts && chown -R isohaccp:isohaccp /app
USER isohaccp

EXPOSE 3001
HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3001/api/v1/health || exit 1

CMD ["node", "backend/dist/index.js"]
