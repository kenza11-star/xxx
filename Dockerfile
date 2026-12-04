FROM node:24-bookworm-slim AS build
WORKDIR /game
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /game
ENV NODE_ENV=production PORT=2567 LITTLE_UNITS_DATA=/data
COPY package*.json ./
RUN npm ci --omit=dev && mkdir /data && chown node:node /data
COPY --from=build /game/dist dist
COPY --from=build /game/build-server build-server
USER node
VOLUME ["/data"]
EXPOSE 2567
CMD ["npm", "start"]
