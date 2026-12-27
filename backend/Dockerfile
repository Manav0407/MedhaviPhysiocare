FROM node:22-alpine

ENV NODE_ENV=production

WORKDIR /app

COPY package.json package-lock.json ./
COPY backend/package.json backend/package-lock.json ./backend/
RUN npm ci --omit=dev --prefix backend

COPY backend ./backend

WORKDIR /app/backend

USER node

EXPOSE 5000

CMD ["node", "server.js"]
