FROM node:24-bookworm-slim AS nodebuild
WORKDIR /campus/backend
COPY campus/backend/package*.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund

FROM python:3.12-slim-bookworm
ENV OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 GRADIO_ANALYTICS_ENABLED=False HF_HUB_DISABLE_TELEMETRY=1
WORKDIR /query
COPY query/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt gunicorn 'psycopg[binary]==3.3.11' 'gradio>=6,<7' 'pandas>=2,<4'
RUN apt-get update && apt-get install -y --no-install-recommends nginx libstdc++6 && useradd -m campus && useradd -m guard && useradd -m firewall
COPY query/ ./
RUN python train_model.py
COPY --from=nodebuild /usr/local/bin/node /usr/local/bin/node
COPY --from=nodebuild /campus /campus
COPY campus /campus
COPY firewall /firewall
COPY monitor /monitor
COPY railway/nginx.conf /gateway/nginx.conf
COPY render/start.sh /gateway/start.sh
RUN mkdir -p /campus/backend/uploads && chown campus /campus/backend/uploads && \
    sed -i "s/const HOST = '0.0.0.0'/const HOST = '127.0.0.1'/" /campus/backend/server.js && \
    sed -i -E 's#http://(campus|query|firewall):#http://127.0.0.1:#g;s/"0.0.0.0", 8080/"127.0.0.1", 8090/' /monitor/watch.py && \
    nginx -t -c /gateway/nginx.conf
WORKDIR /
EXPOSE 8080
CMD ["bash","/gateway/start.sh"]
