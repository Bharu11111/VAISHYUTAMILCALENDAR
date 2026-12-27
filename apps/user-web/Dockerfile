# Vaishyu Tamil Calendar — User Website (`vaishyu-website`)
# Multi-stage build (context: repository root) -> non-root Nginx on Cloud Run port 8080
# Usage: docker build -f apps/user-web/Dockerfile --build-arg VITE_API_BASE_URL=https://api.vaishyutamilcalendar.in .

FROM node:22-alpine AS builder
WORKDIR /workspace

# Install workspace dependencies cleanly
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/types/package.json ./packages/types/package.json
COPY packages/validation/package.json ./packages/validation/package.json
COPY packages/shared-utils/package.json ./packages/shared-utils/package.json
COPY packages/ui/package.json ./packages/ui/package.json
COPY packages/api-client/package.json ./packages/api-client/package.json
COPY apps/user-web/package.json ./apps/user-web/package.json
COPY apps/admin-web/package.json ./apps/admin-web/package.json
RUN npm ci

# Copy shared packages and user-web source
COPY packages ./packages
COPY apps/user-web ./apps/user-web

# Public client-side build args ONLY (never pass DB URLs, service keys, or backend secrets!)
ARG VITE_API_BASE_URL=https://api.vaishyutamilcalendar.in
ARG VITE_FIREBASE_API_KEY=""
ARG VITE_FIREBASE_AUTH_DOMAIN=mithra-tamil-calender.firebaseapp.com
ARG VITE_FIREBASE_PROJECT_ID=mithra-tamil-calender
ARG VITE_FIREBASE_STORAGE_BUCKET=mithra-tamil-calender.firebasestorage.app
ARG VITE_FIREBASE_MESSAGING_SENDER_ID=866462134998
ARG VITE_FIREBASE_APP_ID=""

ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_FIREBASE_API_KEY=$VITE_FIREBASE_API_KEY
ENV VITE_FIREBASE_AUTH_DOMAIN=$VITE_FIREBASE_AUTH_DOMAIN
ENV VITE_FIREBASE_PROJECT_ID=$VITE_FIREBASE_PROJECT_ID
ENV VITE_FIREBASE_STORAGE_BUCKET=$VITE_FIREBASE_STORAGE_BUCKET
ENV VITE_FIREBASE_MESSAGING_SENDER_ID=$VITE_FIREBASE_MESSAGING_SENDER_ID
ENV VITE_FIREBASE_APP_ID=$VITE_FIREBASE_APP_ID

RUN npm run build:user

FROM nginx:1.27-alpine AS runtime
# Configure non-root writable Nginx temp dirs for Cloud Run
RUN rm -f /etc/nginx/conf.d/default.conf \
 && mkdir -p /var/cache/nginx /var/run/nginx \
 && chown -R nginx:nginx /var/cache/nginx /var/run/nginx /usr/share/nginx/html \
 && sed -i 's|/run/nginx.pid|/var/run/nginx/nginx.pid|g' /etc/nginx/nginx.conf \
 && sed -i '/^user /d' /etc/nginx/nginx.conf

COPY apps/user-web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder --chown=nginx:nginx /workspace/apps/user-web/dist /usr/share/nginx/html

USER nginx
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
