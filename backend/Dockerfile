FROM node:24-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci --omit=dev

COPY --chown=node:node . .

ENV NODE_ENV=production
ENV HOST=0.0.0.0

USER node

EXPOSE 3000

CMD ["node", "server.js"]
