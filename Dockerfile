FROM node:20.10.0

WORKDIR /app
COPY . .

RUN corepack enable && pnpm install

EXPOSE 3000
CMD ["node", "src/server.ts"]
