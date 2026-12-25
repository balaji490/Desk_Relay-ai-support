FROM node:22-bookworm-slim AS web
WORKDIR /app
COPY package.json ./
RUN npm install --no-audit
COPY . .
RUN npm run typecheck && npm run build
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
COPY --from=web /app/dist dist
CMD ["sh","-c","alembic upgrade head && uvicorn api:app --host 0.0.0.0 --no-access-log"]
