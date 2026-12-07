FROM node:20-alpine AS builder
WORKDIR /app/services/catalog

COPY services/catalog/package*.json ./
RUN npm install

COPY proto /app/proto
COPY services/catalog/tsconfig.json ./
COPY services/catalog/src ./src
RUN npm run build

FROM node:20-alpine
WORKDIR /app/services/catalog
COPY --from=builder /app/proto /app/proto
COPY --from=builder /app/services/catalog ./
EXPOSE 50054
CMD ["node", "--require", "./dist/tracing.js", "dist/index.js"]