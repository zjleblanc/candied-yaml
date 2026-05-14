# Multi-stage build: static assets are produced on UBI9 Node.js, then served from UBI9 Minimal
# with nginx. The final image is only UBI Minimal + nginx + the Vite `dist/` output.
#
# Base images are multi-arch manifest lists (linux/amd64, linux/arm64). Example:
#   podman build --platform linux/amd64,linux/arm64 -f Containerfile -t candied-yaml:latest .
#
# UBI 9 Minimal: https://catalog.redhat.com/en/software/containers/ubi9/ubi-minimal/615bd9b4075b022acc111bf5

FROM registry.access.redhat.com/ubi9/nodejs-22:1 AS builder
USER 0
WORKDIR /opt/app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json eslint.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build

FROM registry.access.redhat.com/ubi9/ubi-minimal:9.5
RUN microdnf install -y nginx && \
    microdnf clean all && \
    rm -rf /var/cache/yum /var/lib/dnf /usr/share/nginx/html/*
COPY --from=builder /opt/app/dist/ /usr/share/nginx/html/
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
