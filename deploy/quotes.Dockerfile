FROM mcr.microsoft.com/playwright:v1.56.1-noble@sha256:0dbd754198e27995355163ddb7e4e0d727eb841eade98df3432cd4daea772e91 AS browser
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund --ignore-scripts
FROM mcr.microsoft.com/playwright:v1.56.1-noble@sha256:0dbd754198e27995355163ddb7e4e0d727eb841eade98df3432cd4daea772e91
WORKDIR /app
COPY --from=browser /app/node_modules/playwright-core ./node_modules/playwright-core
COPY --from=browser /app/node_modules/prettier ./node_modules/prettier
COPY package.json ./
COPY scripts/storefront-* ./scripts/
COPY src/utils/catalog/links.ts ./src/utils/catalog/
COPY src/data/catalog/storefront-sales.json ./src/data/catalog/
USER pwuser
ENTRYPOINT ["node", "scripts/storefront-sync.mjs", "--json", "--baseline", "-"]
