import json
import os
import sqlite3
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(os.getenv("CAREERPILOT_DATA", ROOT / "data"))
DEFAULT_PROFILE_ID = "default"
PROFILE_SCOPE = ContextVar("careerpilot_profile", default=DEFAULT_PROFILE_ID)
DEFAULTS = {
    "name": "", "email": "", "graduation": 0, "degree": "",
    "roles": [], "locations": [], "types": ["internship", "full-time", "part-time"],
    "experience": "", "experience_months": -1, "daily_limit": 5, "weekly_limit": 25,
    "cooldown_days": 45, "window_start": "09:30", "window_end": "16:30",
    "timezone": "Asia/Kolkata", "reply_minutes": 5, "discovery_minutes": 1440,
    "tailoring": True, "mode": "semi", "agent": "paused", "greenhouse": [], "lever": [], "ashby": [], "smartrecruiters": [],
    "starter_boards": True,
}
STATUSES = ["Discovered", "Resume Prepared", "Ready to Apply", "Application Sent",
            "Awaiting response", "Application acknowledged", "Positive response", "Action required",
            "Assessment pending", "Interview invited", "Offer received", "Rejected", "Manual review"]
STEPS = ["Scheduled Agent Start", "Load User Preferences", "Discover Opportunities", "Check Job Eligibility",
         "Check Duplicate Applications", "Verify Recruiter Contact", "Company Application Policy",
         "Save ATS Application Link", "Analyze Job Description", "Match Master Resume", "Generate Tailored Resume",
         "Validate Resume Claims", "Compose Outreach Email", "Approval or Auto-Send Queue", "Send Email",
         "Update Application Database", "Monitor Recruiter Replies", "Classify Response", "Update Dashboard"]


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


@contextmanager
def connection_at(path, write=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path, timeout=15)
    connection.row_factory = sqlite3.Row
    try:
        connection.execute("PRAGMA foreign_keys = ON")
        if write:
            connection.execute("BEGIN IMMEDIATE")
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


@contextmanager
def profile_scope(profile_id):
    token = PROFILE_SCOPE.set(profile_id)
    try:
        yield
    finally:
        PROFILE_SCOPE.reset(token)


def data_dir():
    profile_id = PROFILE_SCOPE.get()
    return DATA if profile_id == DEFAULT_PROFILE_ID else DATA / "profiles" / profile_id


def db(write=False):
    return connection_at(data_dir() / "careerpilot.db", write)


def registry(write=False):
    return connection_at(DATA / "profiles.db", write)


def init_registry():
    with registry(True) as conn:
        conn.execute("CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, label TEXT NOT NULL)")
        conn.execute("CREATE TABLE IF NOT EXISTS selection (slot INTEGER PRIMARY KEY CHECK(slot=1), profile_id TEXT NOT NULL REFERENCES people(id))")
        conn.execute("INSERT OR IGNORE INTO people VALUES (?,?)", (DEFAULT_PROFILE_ID, "Personal profile"))
        conn.execute("INSERT OR IGNORE INTO selection VALUES (1,?)", (DEFAULT_PROFILE_ID,))


def active_profile():
    with registry() as conn:
        return conn.execute("SELECT profile_id FROM selection WHERE slot=1").fetchone()[0]


def people():
    with registry() as conn:
        return rows(conn, "SELECT * FROM people ORDER BY CASE WHEN id=? THEN 0 ELSE 1 END,label COLLATE NOCASE", (DEFAULT_PROFILE_ID,))


def add_person(label):
    profile_id = uuid4().hex
    with profile_scope(profile_id):
        init()
        with db(True) as conn:
            put(conn, "name", label)
    with registry(True) as conn:
        conn.execute("INSERT INTO people VALUES (?,?)", (profile_id, label))
    return profile_id


def select_person(profile_id):
    with registry(True) as conn:
        conn.execute("UPDATE selection SET profile_id=? WHERE slot=1", (profile_id,))


def rename_person(profile_id, label):
    with registry(True) as conn:
        conn.execute("UPDATE people SET label=? WHERE id=?", (label, profile_id))



def init():
    with db() as conn:
        conn.executescript("""
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS config (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS companies (
            id INTEGER PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE UNIQUE, website TEXT NOT NULL DEFAULT '',
            recruiter TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', evidence TEXT NOT NULL DEFAULT '',
            verified INTEGER NOT NULL DEFAULT 0, policy TEXT NOT NULL DEFAULT 'portal');
        CREATE TABLE IF NOT EXISTS jobs (
            id INTEGER PRIMARY KEY, company_id INTEGER NOT NULL REFERENCES companies(id),
            title TEXT NOT NULL, url TEXT NOT NULL UNIQUE, location TEXT NOT NULL, kind TEXT NOT NULL,
            description TEXT NOT NULL, source TEXT NOT NULL, score INTEGER NOT NULL, eligibility TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'Discovered', created_at TEXT NOT NULL,
            applied_at TEXT, interview_at TEXT, interview_notes TEXT NOT NULL DEFAULT '');
        CREATE TABLE IF NOT EXISTS resumes (
            id INTEGER PRIMARY KEY, job_id INTEGER NOT NULL REFERENCES jobs(id), original TEXT NOT NULL,
            tailored TEXT NOT NULL, matched TEXT NOT NULL, created_at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS emails (
            id INTEGER PRIMARY KEY, job_id INTEGER NOT NULL REFERENCES jobs(id),
            resume_id INTEGER REFERENCES resumes(id), direction TEXT NOT NULL DEFAULT 'out',
            recipient TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, state TEXT NOT NULL,
            created_at TEXT NOT NULL, scheduled_at TEXT, sent_at TEXT, provider_id TEXT UNIQUE, thread_id TEXT,
            last_error TEXT NOT NULL DEFAULT '', auto_queued INTEGER NOT NULL DEFAULT 0);
        CREATE UNIQUE INDEX IF NOT EXISTS one_active_outreach ON emails(job_id)
            WHERE direction='out' AND state IN ('draft','queued','sending','uncertain','sent');
        CREATE TABLE IF NOT EXISTS events (
            id INTEGER PRIMARY KEY, step TEXT NOT NULL, state TEXT NOT NULL, detail TEXT NOT NULL,
            created_at TEXT NOT NULL, run_id TEXT NOT NULL DEFAULT '');
        """)
        columns = {column["name"] for column in conn.execute("PRAGMA table_info(emails)")}
        if "auto_queued" not in columns:
            conn.execute("ALTER TABLE emails ADD COLUMN auto_queued INTEGER NOT NULL DEFAULT 0")
        job_columns = {column["name"] for column in conn.execute("PRAGMA table_info(jobs)")}
        if "resume_matches" not in job_columns:
            conn.execute("ALTER TABLE jobs ADD COLUMN resume_matches TEXT NOT NULL DEFAULT '[]'")
        if "work_mode" not in job_columns:
            conn.execute("ALTER TABLE jobs ADD COLUMN work_mode TEXT NOT NULL DEFAULT 'unknown'")
        for column in ("source_date", "date_kind"):
            if column not in job_columns:
                conn.execute(f"ALTER TABLE jobs ADD COLUMN {column} TEXT NOT NULL DEFAULT ''")
        resume_columns = {column["name"] for column in conn.execute("PRAGMA table_info(resumes)")}
        if "review" not in resume_columns:
            conn.execute("ALTER TABLE resumes ADD COLUMN review TEXT NOT NULL DEFAULT '{}'")


def settings(conn):
    values = dict(DEFAULTS)
    for row in conn.execute("SELECT * FROM config WHERE key != 'profile'"):
        if row["key"] in values:
            values[row["key"]] = json.loads(row["value"])
    return values


def put(conn, key, value):
    conn.execute("INSERT INTO config VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                 (key, json.dumps(value)))


def profile(conn):
    row = conn.execute("SELECT value FROM config WHERE key='profile'").fetchone()
    return json.loads(row[0]) if row else None


def rows(conn, query, params=()):
    return [dict(row) for row in conn.execute(query, params)]


def event(step, state, detail, run=""):
    with db(True) as conn:
        conn.execute("INSERT INTO events(step,state,detail,created_at,run_id) VALUES (?,?,?,?,?)",
                     (step, state, detail, now(), run))


JOB_QUERY = """SELECT j.*, c.name AS company, c.recruiter, c.email AS recruiter_email, c.policy,
                      c.verified, c.evidence, c.website AS company_website,
                      (SELECT MAX(r.id) FROM resumes r WHERE r.job_id=j.id) AS resume_id
               FROM jobs j JOIN companies c ON c.id=j.company_id"""
