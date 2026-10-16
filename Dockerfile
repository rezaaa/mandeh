FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build
RUN npm prune --omit=dev && npm cache clean --force

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    SQLITE_PATH=/data/installments.sqlite
COPY package.json package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/next.config.ts ./next.config.ts
COPY --from=build /app/drizzle/sqlite ./drizzle/sqlite
COPY --from=build /app/scripts/migrate-sqlite.mjs ./scripts/migrate-sqlite.mjs
USER node
EXPOSE 3000
CMD ["sh", "-c", "node scripts/migrate-sqlite.mjs && exec node node_modules/next/dist/bin/next start -H 0.0.0.0 -p 3000"]
