FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/compiler-core/package.json packages/compiler-core/
COPY packages/rule-packs/package.json packages/rule-packs/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
COPY staff-console/package.json staff-console/

RUN npm ci

COPY staff-console staff-console

RUN npm run build --workspace=@isohaccp/staff-console

FROM nginx:1.27-alpine
COPY --from=builder /app/staff-console/dist /usr/share/nginx/html
RUN printf 'server {\n  listen 80;\n  root /usr/share/nginx/html;\n  index index.html;\n  client_max_body_size 10m;\n  gzip on;\n  gzip_types text/plain text/css application/javascript application/json image/svg+xml;\n  add_header X-Frame-Options "DENY" always;\n  add_header X-Content-Type-Options "nosniff" always;\n  add_header Referrer-Policy "strict-origin-when-cross-origin" always;\n  add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;\n  add_header X-Robots-Tag "noindex, nofollow" always;\n  add_header Content-Security-Policy "default-src '\''self'\''; script-src '\''self'\''; style-src '\''self'\'' '\''unsafe-inline'\'' https://fonts.googleapis.com; font-src '\''self'\'' data: https://fonts.gstatic.com; img-src '\''self'\'' data: blob:; connect-src '\''self'\''; object-src '\''none'\''; frame-ancestors '\''none'\''; base-uri '\''self'\''; form-action '\''self'\''" always;\n  location /api/v1/staff/ {\n    proxy_pass http://backend:3001/api/v1/staff/;\n    proxy_http_version 1.1;\n    proxy_set_header Host $host;\n    proxy_set_header X-Real-IP $remote_addr;\n    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n    proxy_set_header X-Forwarded-Proto $scheme;\n  }\n  location / {\n    try_files $uri $uri/ /index.html;\n  }\n}\n' > /etc/nginx/conf.d/default.conf
EXPOSE 80
