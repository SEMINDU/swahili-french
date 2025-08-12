FROM node:22-bookworm-slim AS build
WORKDIR /usr/src/app

# Faster installs on device
COPY package.json package-lock.json* ./
RUN npm ci --only=production || npm i --production

COPY . .

ENV NODE_ENV=production
EXPOSE 80
CMD ["npm","start"]
