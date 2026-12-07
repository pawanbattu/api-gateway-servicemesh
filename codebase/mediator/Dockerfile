FROM node:20-alpine AS builder
WORKDIR /app/mediator

COPY mediator/package*.json ./
RUN npm install

COPY proto /app/proto
COPY mediator/tsconfig.json ./
COPY mediator/src ./src
RUN npm run build

FROM node:20-alpine
WORKDIR /app/mediator
COPY --from=builder /app/proto /app/proto
COPY --from=builder /app/mediator ./
EXPOSE 8080
CMD ["node", "--require", "./dist/tracing.js", "dist/index.js"]