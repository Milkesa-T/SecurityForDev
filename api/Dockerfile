FROM node:20-bookworm-slim

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev

COPY src ./src

RUN mkdir -p /app/data /app/logs

EXPOSE 3001

CMD ["node", "src/server.js"]
