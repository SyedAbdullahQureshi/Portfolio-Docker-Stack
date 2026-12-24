import os, secrets
from pathlib import Path
p = Path(__file__).resolve().with_name(".env")
if not p.exists():
    with os.fdopen(os.open(p, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "w") as out:
        for key in ["MYSQL_ROOT", "CAMPUS_DB", "CAMPUS_SESSION", "QUERY_SIGNING"]:
            print(key, secrets.token_hex(32), sep="=", file=out)
