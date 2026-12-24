FROM python:3.12-slim
WORKDIR /app
COPY --chmod=0644 watch.py index.html ./
USER 65534
CMD ["python","-u","watch.py"]
