# One image runs the whole app: the server also serves the built website.

FROM node:22-slim AS website
WORKDIR /app
COPY shared shared
COPY frontend/package*.json frontend/
RUN npm --prefix frontend ci
COPY frontend frontend
RUN npm --prefix frontend run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY backend/package*.json backend/
RUN npm --prefix backend ci --omit=dev
COPY backend backend
COPY shared shared
COPY --from=website /app/frontend/dist frontend/dist
USER node
WORKDIR /app/backend
EXPOSE 5050
CMD ["node", "server.js"]
