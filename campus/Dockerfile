FROM node:24-bookworm-slim
WORKDIR /app/backend
COPY backend/package*.json ./
RUN --mount=type=secret,id=buildca if [ -f /run/secrets/buildca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/buildca; fi && npm ci --omit=dev --ignore-scripts --no-audit --no-fund && mkdir -p uploads && chown node uploads
COPY --chown=node:node backend ./
COPY --chown=node:node frontend ../frontend
USER node
CMD ["node","server.js"]
