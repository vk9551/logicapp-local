FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY src/ ./src/
COPY secrets.json .
EXPOSE 8200
CMD ["node", "src/index.js"]
