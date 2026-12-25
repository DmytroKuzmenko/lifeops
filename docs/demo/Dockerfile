# Builds the production build and the recorder. Build it from the repository root, see record.sh.
FROM node:24-bookworm-slim AS web
WORKDIR /src
RUN corepack enable pnpm
COPY . .
RUN pnpm install --frozen-lockfile && pnpm build

# The browsers in the image belong to the Playwright version of its tag: change both together.
FROM mcr.microsoft.com/playwright:v1.65.1-noble
WORKDIR /demo
RUN npm install --no-audit --no-fund --no-save playwright@1.65.1 sharp@0.35.6
COPY --from=web /src/apps/web/dist /demo/dist
COPY apps/web/e2e/serve-dist.mjs /demo/e2e/
COPY docs/demo/recorder.mjs docs/demo/record.mjs /demo/
ENV HOME=/tmp
CMD ["sh", "-c", "node e2e/serve-dist.mjs 4400 & sleep 1 && node record.mjs"]
