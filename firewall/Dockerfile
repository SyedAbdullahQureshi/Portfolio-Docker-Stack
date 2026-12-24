FROM python:3.12-slim
WORKDIR /app
RUN --mount=type=secret,id=buildca if [ -f /run/secrets/buildca ]; then export PIP_CERT=/run/secrets/buildca; fi && pip install --no-cache-dir "gradio>=6,<7" "pandas>=2,<4" && useradd -m app
COPY firewall_rules/*.py firewall_rules/
COPY sample_policy.csv .
RUN chmod -R a+rX /app
USER app
ENV GRADIO_ANALYTICS_ENABLED=False HF_HUB_DISABLE_TELEMETRY=1
CMD ["python","-c","from firewall_rules.ui import launch_app; launch_app(show_error=False)"]
