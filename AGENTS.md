# Local stack
Keep ports bound to loopback and MySQL inside the Compose network.
Never commit .env, account databases, trained models or uploaded files.
Use python3 init.py on a fresh checkout. Validate with docker compose config --quiet.
Run python3 check.py against a running stack. The optional --drill stops Campus
briefly and requires a maintenance window. Preserve named volumes and .env.
