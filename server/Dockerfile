FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY prisma ./prisma
RUN npx prisma generate

COPY tsconfig.json ./
COPY src ./src
RUN npm install --no-save typescript && npm run build && npm uninstall typescript

EXPOSE 4000

CMD ["node", "dist/index.js"]
