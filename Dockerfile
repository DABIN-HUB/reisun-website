ARG NGINX_RUNTIME_IMAGE=nginx:stable-alpine
FROM node:lts AS base
WORKDIR /app

FROM base AS deps
COPY package*.json ./
RUN npm ci

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG SITE_RELEASE_ID=local
ARG QUOTE_CODE=local
ENV SITE_ENV=production
RUN REISUN_SHELL=1 npm run build

# The digest participates in the cache key, unlike a BuildKit secret mount.
ARG QUOTE_BATCH=none
RUN --mount=type=secret,id=quotes,target=/run/secrets/quotes \
    if [ "$QUOTE_BATCH" != none ]; then \
      test "$(sha256sum /run/secrets/quotes | cut -d' ' -f1)" = "$QUOTE_BATCH" && \
      REISUN_QUOTES=/run/secrets/quotes npm run build -- --outDir .astro/quoted && \
      node scripts/package-quotes.mjs dist .astro/quoted /run/secrets/quotes; \
    fi

# Export only the generated website; no runtime image/container update is needed.
FROM scratch AS static-artifact
COPY --from=build /app/dist/ /

# Long-lived hot-publish runtime. Mount the entire release parent at /srv/site.
FROM ${NGINX_RUNTIME_IMAGE} AS hot-runtime
LABEL io.reisun.static-hot-publish="1"
COPY ./nginx/hot-publish.conf /etc/nginx/nginx.conf
EXPOSE 8080

# Keep the original standalone image as the default build target.
FROM nginx:stable-alpine AS deploy
COPY --from=build /app/dist /usr/share/nginx/html
COPY ./nginx/nginx.conf /etc/nginx/nginx.conf

EXPOSE 8080
