# Stage 1: build the SPA. VITE_* variables are read at build time only.
FROM node:20-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Build-time public values only. VITE_API_URL stays empty on purpose: the app
# defaults to `/api`, which nginx proxies to the backend (same-origin, no CORS).
# VITE_GOOGLE_CLIENT_ID is a public OAuth client id (not a secret).
ARG VITE_API_URL=""
ARG VITE_GOOGLE_CLIENT_ID=""
ENV VITE_API_URL=$VITE_API_URL \
    VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID

RUN npm run lint && npm run build

# Stage 2: static file server + API reverse proxy.
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=5 \
    CMD wget -qO- http://localhost/healthz || exit 1

# nginx image already drops to the unprivileged `nginx` user for workers.
CMD ["nginx", "-g", "daemon off;"]
