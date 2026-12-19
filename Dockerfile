# Treasury: builds the app, then runs only the self-contained Nitro output
# (ADR-0005). GitHub Actions builds it on version tags and pushes it to Docker
# Hub (.github/workflows/docker-publish.yml); see docs/setup/deploy.md.

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Vite inlines the client ID into the browser bundle at build time, so it is a
# build argument, not a runtime variable. It is public (docs/setup/google-cloud.md);
# the workflow passes the repository variable of the same name.
ARG VITE_GOOGLE_CLIENT_ID
ENV VITE_GOOGLE_CLIENT_ID=${VITE_GOOGLE_CLIENT_ID}
RUN test -n "$VITE_GOOGLE_CLIENT_ID" || (echo "VITE_GOOGLE_CLIENT_ID build arg is required" && exit 1)
RUN npm run build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.output ./.output
COPY --from=build --chown=node:node /app/drizzle ./drizzle
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/manifest.webmanifest >/dev/null || exit 1
CMD ["node", ".output/server/index.mjs"]
