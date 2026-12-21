FROM node:22-alpine

WORKDIR /app
COPY --chown=node:node backend/*.mjs backend/sources.json backend/x-organizers.json ./backend/
COPY --chown=node:node data/cities.json data/snapshot.json ./data/
RUN mkdir /data && chown node:node /data

ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787 SCOUT_DATA_DIR=/data
USER node
EXPOSE 8787
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/healthz').then(r => { if (!r.ok) process.exitCode = 1 }).catch(() => { process.exitCode = 1 })"]

CMD ["node", "backend/server.mjs"]
