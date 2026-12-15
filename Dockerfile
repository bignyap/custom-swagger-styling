# Step 1: Build the React app
FROM node:22-alpine3.20 AS build

WORKDIR /app

ENV SCARF_ANALYTICS=false

# Copy package manifests and install strictly from lockfile
COPY package.json package-lock.json ./
RUN npm ci

# Copy application source (filtered by .dockerignore)
COPY . .

# Build the app for production
RUN npm run build

# Step 2: Serve the app with unprivileged nginx on patched Alpine
FROM alpine:3.24

RUN apk upgrade --no-cache \
    && apk add --no-cache nginx \
    && sed -i '/^user /d' /etc/nginx/nginx.conf \
    && mkdir -p /var/lib/nginx/tmp /var/log/nginx /run/nginx /usr/share/nginx/html \
    && chown -R nginx:nginx /var/lib/nginx /var/log/nginx /run/nginx /etc/nginx/http.d /usr/share/nginx/html

# Copy hardened server config
COPY nginx.conf /etc/nginx/http.d/default.conf

# Copy the built files to nginx's html folder
COPY --from=build --chown=nginx:nginx /app/build /usr/share/nginx/html

USER nginx

# Expose unprivileged port
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1

# Start nginx
CMD ["nginx", "-g", "pid /tmp/nginx.pid; daemon off;"]
