FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN --mount=type=secret,id=buildca if [ -f /run/secrets/buildca ]; then export PIP_CERT=/run/secrets/buildca; fi && pip install --no-cache-dir -r requirements.txt gunicorn && useradd -m app && mkdir /state && chown app /state
COPY config config
COPY queryguard/*.py queryguard/
COPY train_model.py app.py ./
RUN python train_model.py
RUN chmod -R a+rX /app
USER app
ENV QUERYGUARD_DATA_DIR=/state OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
CMD ["gunicorn","--bind=0.0.0.0:5000","--workers=1","--threads=2","--timeout=60","app:app"]
