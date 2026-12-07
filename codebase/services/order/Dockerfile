FROM node:20-alpine AS builder
WORKDIR /app/services/order

COPY services/order/package*.json ./
RUN npm install

COPY proto /app/proto
COPY services/order/tsconfig.json ./
COPY services/order/src ./src
RUN npm run build

FROM node:20-alpine
WORKDIR /app/services/order
COPY --from=builder /app/proto /app/proto
COPY --from=builder /app/services/order ./
EXPOSE 50053
CMD ["node", "--require", "./dist/tracing.js", "dist/index.js"]