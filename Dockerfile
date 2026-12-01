# syntax=docker/dockerfile:1
# Production image of the SDMC website + admin (docs/admin/08_DEPLOYMENT_GUIDE.md §4).
# Build from the repository root (the application folder; content and styles live in site/):
#   docker build --build-arg SDMC_ENV=production -t sdmc-web .   # the web server
#   docker build --target tools -t sdmc-tools .   # migrations, seed, owner
# The web image runs the standalone server from /app.
# The image contains no secrets and no .env: DATABASE_URL and the other variables are set by the host.
# Not verified on this machine (the Docker daemon was not running); see docs/admin/07_TEST_RESULTS.md.

ARG NODE_IMAGE=node:24-bookworm-slim

FROM ${NODE_IMAGE} AS deps
WORKDIR /repo/sdmc-nextjs
COPY package.json package-lock.json ./
# Lifecycle scripts stay disabled; the client is generated explicitly below.
RUN npm ci --ignore-scripts
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npx prisma generate

FROM deps AS build
WORKDIR /repo/sdmc-nextjs
COPY . ./
# A build serves one environment (headers and redirects are fixed at build time):
#   --build-arg SDMC_ENV=production for the live site; staging otherwise.
ARG SDMC_ENV=staging
ENV NEXT_TELEMETRY_DISABLED=1 SDMC_ENV=${SDMC_ENV}
RUN npm run build

# One-off administrative commands against the configured database:
#   docker run --rm -e DATABASE_URL=… sdmc-tools npm run db:migrate
#   docker run --rm -e DATABASE_URL=… sdmc-tools npm run db:seed
FROM build AS tools
ENV NODE_ENV=production
USER node
CMD ["npm", "run", "db:migrate"]

FROM ${NODE_IMAGE} AS web
ARG SDMC_ENV=staging
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000 SDMC_ENV=${SDMC_ENV}
WORKDIR /app
COPY --from=build --chown=node:node /repo/sdmc-nextjs/.next/standalone ./
USER node
EXPOSE 3000
CMD ["node", "server.js"]
