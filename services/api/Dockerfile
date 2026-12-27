# Vaishyu Tamil Calendar — Central Backend REST API (Google Cloud Run)
# Multi-stage TypeScript build -> non-root Node 22 Alpine runtime

FROM node:22-alpine AS builder
WORKDIR /app/services/api
COPY services/api/package.json ./
RUN npm install
COPY services/api/tsconfig.json ./
COPY services/api/src ./src
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080

RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY services/api/package.json ./services/api/package.json
COPY --from=builder /app/services/api/dist ./services/api/dist
COPY database/migrations ./database/migrations
COPY database/migrate.mjs ./database/migrate.mjs
COPY database/seed.mjs ./database/seed.mjs

WORKDIR /app/services/api
RUN npm install --omit=dev && chown -R appuser:appgroup /app

USER appuser
EXPOSE 8080
CMD ["node", "dist/index.js"]
