# One image for Railway now and any container host later (AWS App Runner, ECS, Lightsail).
# Build: docker build -t moms-era-store .   Run: see docs/deployment-railway.md
FROM node:22-bookworm-slim

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    MEDIA_DIR=/data/media
WORKDIR /app
# pnpm version from package.json "packageManager"; npm retries flaky downloads, corepack does not.
RUN npm install -g pnpm@9.15.4

# Dependencies first, so code changes don't reinstall them. Dev tools (tsx) stay in the image:
# the deploy, seed and create-owner commands use them.
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod=false

COPY . .
# The public address is baked into a few static pages, so pass it at build time too.
ARG SITE_URL
ENV SITE_URL=${SITE_URL}
RUN pnpm build

# Uploaded photos live on a mounted volume at /data (Railway volume, or a disk elsewhere).
RUN mkdir -p /data/media && chown -R node:node /data /app/.next
USER node
EXPOSE 3000
# next start listens on $PORT (Railway sets it) on all interfaces.
CMD ["sh", "-c", "pnpm start --port ${PORT:-3000}"]
