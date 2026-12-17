# Development image used by docker-compose.yml (Vite dev server).
FROM node:22-slim

WORKDIR /app

RUN npm install -g pnpm@10.34.10

# Copy dependency files first to leverage Docker layer caching.
# pnpm-workspace.yaml carries the allowlist of packages with build scripts (esbuild).
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

# Run as the unprivileged user that the node image provides.
RUN chown -R node /app
USER node

EXPOSE 5173

CMD ["pnpm", "dev", "--host"]
