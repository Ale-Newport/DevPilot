FROM node:26-bookworm
WORKDIR /opt/devpilot
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
RUN apt-get update && apt-get install -y --no-install-recommends gh && rm -rf /var/lib/apt/lists/* && npm install -g @openai/codex@0.179.0 --ignore-scripts && codex --version
COPY services ./services
RUN mkdir /home/node/Projects && chown node:node /home/node/Projects
USER node
ENV DP_ROOT=/home/node/Projects
HEALTHCHECK --interval=60s --timeout=10s CMD node -e "require('fs').accessSync(process.env.DP_ROOT,6);process.kill(1,0)"
CMD ["node","services/agent.ts"]
