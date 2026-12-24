FROM node:24-bookworm-slim AS nodebuild
WORKDIR /campus/backend
COPY campus/backend/package*.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
FROM python:3.12-slim-bookworm
ENV OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 GRADIO_ANALYTICS_ENABLED=False HF_HUB_DISABLE_TELEMETRY=1
WORKDIR /query
COPY query/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt gunicorn 'gradio>=6,<7' 'pandas>=2,<4'
COPY query/ ./
RUN python train_model.py
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends mariadb-server-core mariadb-client-core nginx libstdc++6 && command -v mariadb-install-db && useradd -m campus && useradd -m guard && useradd -m firewall && (id mysql || useradd -M mysql)
COPY --from=nodebuild /usr/local/bin/node /usr/local/bin/node
COPY --from=nodebuild /campus /campus
COPY campus /campus
COPY firewall /firewall
COPY monitor /monitor
COPY db/schema.sql /schema.sql
COPY railway/ /gateway/
RUN ln -s /state/uploads /campus/backend/uploads && sed -i "s/const HOST = '0.0.0.0'/const HOST = '127.0.0.1'/" /campus/backend/server.js && sed -i -E 's#http://(campus|query|firewall):#http://127.0.0.1:#g;s/"0.0.0.0", 8080/"127.0.0.1", 8090/' /monitor/watch.py && nginx -t -c /gateway/nginx.conf
WORKDIR /
CMD ["bash","/gateway/start.sh"]
