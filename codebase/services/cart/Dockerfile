FROM node:20-alpine AS builder
WORKDIR /app/services/cart

COPY services/cart/package*.json ./
RUN npm install

COPY proto /app/proto
COPY services/cart/tsconfig.json ./
COPY services/cart/src ./src
RUN npm run build

FROM node:20-alpine
WORKDIR /app/services/cart
COPY --from=builder /app/proto /app/proto
COPY --from=builder /app/services/cart ./
EXPOSE 50052
CMD ["node", "--require", "./dist/tracing.js", "dist/index.js"]