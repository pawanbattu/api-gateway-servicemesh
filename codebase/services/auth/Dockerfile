FROM node:20-alpine AS builder
WORKDIR /app/services/auth

COPY services/auth/package*.json ./
RUN npm install

COPY proto /app/proto
COPY services/auth/tsconfig.json ./
COPY services/auth/src ./src
RUN npm run build

FROM node:20-alpine
WORKDIR /app/services/auth
COPY --from=builder /app/proto /app/proto
COPY --from=builder /app/services/auth ./
EXPOSE 50051
CMD ["node", "--require", "./dist/tracing.js", "dist/index.js"]