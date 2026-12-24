"""Persistent QueryGuard storage on PostgreSQL, separate from Campus tables."""
import os
import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb


def connect():
    return psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row, connect_timeout=10)


def initialize():
    with connect() as db:
        db.execute("""CREATE TABLE IF NOT EXISTS guard_users (
            id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            username TEXT UNIQUE NOT NULL, email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL, registration_date TIMESTAMPTZ DEFAULT now())""")
        db.execute("""CREATE TABLE IF NOT EXISTS guard_events (
            id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, account TEXT NOT NULL,
            timestamp TEXT NOT NULL, ip TEXT NOT NULL, attack_type TEXT NOT NULL,
            severity TEXT NOT NULL, action TEXT NOT NULL, confidence REAL NOT NULL,
            patterns JSONB NOT NULL)""")
        db.execute("CREATE INDEX IF NOT EXISTS guard_recent ON guard_events(account, id DESC)")


def get_user(username):
    with connect() as db:
        return db.execute("SELECT * FROM guard_users WHERE username = %s", (username,)).fetchone()


def register(username, email, password_hash):
    with connect() as db:
        return db.execute("""INSERT INTO guard_users(username,email,password_hash)
            VALUES (%s,%s,%s) ON CONFLICT DO NOTHING""", (username,email,password_hash)).rowcount == 1


def log_threat(report, db_path):
    with connect() as db:
        db.execute("""INSERT INTO guard_events
            (account,timestamp,ip,attack_type,severity,action,confidence,patterns)
            VALUES (%s,%s,%s,%s,%s,%s,%s,%s)""",
            (db_path.stem, report.timestamp, report.ip, report.attack_type,
             report.severity, report.action, report.confidence, Jsonb(report.matched_patterns)))


def get_recent_threats(limit, db_path):
    with connect() as db:
        return db.execute("""SELECT id,timestamp,ip,attack_type,severity,action,confidence,patterns
            FROM guard_events WHERE account = %s ORDER BY id DESC LIMIT %s""",
            (db_path.stem, limit)).fetchall()
