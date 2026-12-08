# syntax=docker/dockerfile:1
# Game server (Colyseus). Build context: the repository root, because it shares code with the web app.
#   docker build -f docker/game.Dockerfile .

FROM node:22-alpine AS build
WORKDIR /repo
COPY server/package.json server/package-lock.json server/.npmrc ./server/
RUN --mount=type=cache,target=/root/.npm cd server && npm ci
COPY shared ./shared
COPY server ./server
# One small bundle of our own code; installed packages stay external.
RUN cd server && npm run build

FROM node:22-alpine AS prod-deps
WORKDIR /app
COPY server/package.json server/package-lock.json server/.npmrc ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production PORT=2567
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /repo/server/dist ./dist
COPY --chown=node:node server/package.json ./
USER node
EXPOSE 2567
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=5 \
  CMD wget -qO- http://127.0.0.1:2567/health >/dev/null || exit 1
CMD ["node", "dist/index.js"]
