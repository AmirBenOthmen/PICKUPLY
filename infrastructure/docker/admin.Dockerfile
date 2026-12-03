# syntax=docker/dockerfile:1.7
# PICKUPLY Admin dashboard — static build served by nginx. Build from the repository root:
#   docker build -f infrastructure/docker/admin.Dockerfile --build-arg VITE_API_URL=https://api.example.tn -t pickuply-admin .

FROM node:24-alpine AS build
RUN npm install -g pnpm@10.34.9
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter "@pickuply/admin-web..." --filter "pickuply"
ARG VITE_API_URL
ENV VITE_API_URL=${VITE_API_URL}
RUN pnpm --filter @pickuply/admin-web exec vite build

FROM nginx:1.29-alpine AS runtime
COPY infrastructure/docker/admin.nginx.conf /etc/nginx/conf.d/default.conf
COPY infrastructure/docker/admin.security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /repo/apps/admin-web/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
