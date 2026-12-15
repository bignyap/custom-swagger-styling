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

# Step 2: Serve the app with unprivileged nginx
FROM nginxinc/nginx-unprivileged:stable-alpine

# Patch base OS packages to resolve upstream CVEs, then drop back to non-root user
USER 0
RUN apk upgrade --no-cache
USER 101

# Copy hardened server config
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy the built files to nginx's html folder
COPY --from=build /app/build /usr/share/nginx/html

# Expose unprivileged port
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1

# Start nginx
CMD ["nginx", "-g", "daemon off;"]
