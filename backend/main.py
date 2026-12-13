import asyncio
import io
import json
import logging
import os
import re
from contextlib import asynccontextmanager
from datetime import datetime, time, timezone
from threading import RLock
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from dotenv import load_dotenv

load_dotenv()

from apscheduler.schedulers.background import BackgroundScheduler
from fastapi import BackgroundTasks, FastAPI, File, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

from . import agents, discovery, gmail, job_fit, resume_review, store, workflow
from .resume_import import MAX_RESUME_TEXT, MAX_UPLOAD_BYTES, ResumeImportError, extract_resume
from .store import DEFAULTS, JOB_QUERY, ROOT, STATUSES, STEPS, db, event, init, now, profile, put, rows, settings

EMAIL = re.compile(r"[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+")
DIST = ROOT / "frontend" / "dist"
PROFILE_LOCK = RLock()


def scheduled(profile_id, action, **kwargs):
    with store.profile_scope(profile_id):
        action(**kwargs)


def schedule(scheduler):
    with PROFILE_LOCK:
        profile_id = store.active_profile()
        with store.profile_scope(profile_id), db() as conn:
            config = settings(conn)
        scheduler.add_job(scheduled, "interval", minutes=config["discovery_minutes"],
                          args=[profile_id, workflow.scan], id="discover", replace_existing=True)
        scheduler.add_job(scheduled, "interval", minutes=1, args=[profile_id, workflow.mail_tick],
                          id="queue", replace_existing=True)
        scheduler.add_job(scheduled, "interval", minutes=config["reply_minutes"], args=[profile_id, workflow.mail_tick],
                          kwargs={"check_replies": True}, id="replies", replace_existing=True)


def refresh_matches():
    with db(True) as conn:
        discovery.Matcher(settings(conn), discovery.signals(profile(conn))).rescore(conn)


@asynccontextmanager
async def lifespan(app):
    store.init_registry()
    with store.profile_scope(store.active_profile()):
        init()
        refresh_matches()
    scheduler = BackgroundScheduler(timezone="UTC")
    schedule(scheduler)
    scheduler.start()
    app.state.scheduler = scheduler
    try:
        yield
    finally:
        scheduler.shutdown(wait=False)


app = FastAPI(title="CareerPilot AI", lifespan=lifespan)


@app.middleware("http")
async def same_origin(request, call_next):
    if request.method in {"POST", "PATCH", "PUT", "DELETE"}:
        from urllib.parse import urlparse

        origin = request.headers.get("origin")
        forwarded = request.headers.get("x-forwarded-host", "").split(",")[0].strip()
        allowed = {request.headers.get("host"), urlparse(os.getenv("CAREERPILOT_ORIGIN", "")).netloc or None}
        if forwarded and request.client and request.client.host in {"127.0.0.1", "::1"}:
            allowed.add(forwarded)
        if origin and urlparse(origin).netloc not in allowed:
            return JSONResponse({"detail": "Use CareerPilot from its own dashboard."}, status_code=403)
    if request.url.path.startswith("/api/"):
        current = store.active_profile()
        expected = request.headers.get("x-careerpilot-profile") or request.query_params.get("profile")
        if expected and expected != current:
            return JSONResponse({"detail": "The active profile changed. Refresh CareerPilot before continuing."},
                                status_code=409)
        with store.profile_scope(current):
            return await call_next(request)
    return await call_next(request)


def fail(detail, code=422):
    raise HTTPException(code, detail)


def utc(value):
    if not value:
        return None
    try:
        stamp = datetime.fromisoformat(value)
        if stamp.tzinfo is None:
            raise ValueError
        return stamp.astimezone(timezone.utc).isoformat(timespec="seconds")
    except ValueError:
        fail("Provide an ISO date and time with a timezone.")


def ensure(conn, table, item_id):
    if not conn.execute(f"SELECT 1 FROM {table} WHERE id=?", (item_id,)).fetchone():
        fail("Record not found.", 404)


class JobIn(BaseModel):
    company: str = Field(min_length=1, max_length=200)
    title: str = Field(min_length=1, max_length=200)
    url: str = Field(max_length=2000)
    location: str = Field(default="", max_length=300)
    kind: str = "unknown"
    work_mode: str = "unknown"
    description: str = Field(default="", max_length=20000)


class JobUpdate(BaseModel):
    status: str
    interview_at: str | None = None
    interview_notes: str | None = Field(default=None, max_length=4000)


class CompanyIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    website: str = Field(default="", max_length=2000)
    recruiter: str = Field(default="", max_length=200)
    email: str = Field(default="", max_length=320)
    evidence: str = Field(default="", max_length=2000)
    verified: bool = False
    policy: str = "portal"


class EmailEdit(BaseModel):
    subject: str = Field(min_length=1, max_length=300)
    body: str = Field(min_length=1, max_length=15000)


class Approval(BaseModel):
    scheduled_at: str | None = None


class PersonIn(BaseModel):
    label: str = Field(min_length=1, max_length=80)


def person_label(value):
    label = " ".join(value.label.split())
    if not label:
        fail("Enter a profile name.")
    return label


def activate_person(profile_id, request):
    current = store.active_profile()
    if current == profile_id:
        return
    if not workflow.mail_lock.acquire(blocking=False):
        fail("Gmail is finishing a task. Try switching profiles again in a moment.", 409)
    try:
        with store.profile_scope(profile_id):
            init()
            refresh_matches()
        with store.profile_scope(current), db(True) as conn:
            if settings(conn)["agent"] == "running":
                put(conn, "agent", "paused")
        store.select_person(profile_id)
        with store.profile_scope(profile_id):
            event("Load User Preferences", "complete", "Candidate profile selected.")
        schedule(request.app.state.scheduler)
    finally:
        workflow.mail_lock.release()


@app.post("/api/people")
def create_person(value: PersonIn):
    with PROFILE_LOCK:
        profile_id = store.add_person(person_label(value))
    return {"id": profile_id}


@app.post("/api/people/{profile_id}/select")
def select_person(profile_id: str, request: Request):
    with PROFILE_LOCK:
        if profile_id not in {person["id"] for person in store.people()}:
            fail("Candidate profile not found.", 404)
        activate_person(profile_id, request)
    return {"id": profile_id}


@app.patch("/api/people/{profile_id}")
def rename_person(profile_id: str, value: PersonIn):
    with PROFILE_LOCK:
        if profile_id not in {person["id"] for person in store.people()}:
            fail("Candidate profile not found.", 404)
        store.rename_person(profile_id, person_label(value))
    return {"id": profile_id}



@app.get("/api/state")
def state():
    with db() as conn:
        master = profile(conn)
        config = settings(conn)
        job_list = rows(conn, JOB_QUERY + " ORDER BY j.created_at DESC,j.id DESC")
        last_discovery = conn.execute(
            "SELECT * FROM events WHERE step='Discover Opportunities' AND run_id != '' ORDER BY id DESC LIMIT 1"
        ).fetchone()
        signals = discovery.signals(master)
        matcher = discovery.Matcher(config, signals)
        for job in job_list:
            job["resume_matches"] = json.loads(job["resume_matches"])
            details = matcher.assess(job)[4]
            job["job_fit"] = details
            job["experience_fit"] = details["experience"]
            job["location_fit"] = job_fit.location(job, config)
            job["region"] = job_fit.opportunity_region(job)
        return {
            "settings": config, "profile": master, "statuses": STATUSES, "steps": STEPS,
            "profile_id": store.PROFILE_SCOPE.get(), "people": store.people(), "resume_signals": signals,
            "adzuna": discovery.adzuna_enabled(),
            "last_discovery": dict(last_discovery) if last_discovery else None,
            "discovery_flow": rows(conn, """SELECT * FROM events WHERE run_id=? AND step IN ('Match Master Resume',
                                   'Discover Opportunities','Check Job Eligibility','Save Matching Opportunities') ORDER BY id""",
                                   (last_discovery["run_id"],)) if last_discovery else [],
            "discovery_running": workflow.discovery_locks[store.PROFILE_SCOPE.get()].locked(),
            "gmail": gmail.token_path().is_file(), "source_available": bool(source_archive()),
            "jobs": job_list,
            "companies": rows(conn, "SELECT * FROM companies ORDER BY name"),
            "emails": rows(conn, """SELECT e.*,j.title,c.name AS company FROM emails e JOIN jobs j ON j.id=e.job_id
                                    JOIN companies c ON c.id=j.company_id ORDER BY e.id DESC"""),
            "resumes": rows(conn, """SELECT r.id,r.job_id,r.created_at,j.title,c.name AS company FROM resumes r
                                     JOIN jobs j ON j.id=r.job_id JOIN companies c ON c.id=j.company_id ORDER BY r.id DESC"""),
            "events": rows(conn, "SELECT * FROM events ORDER BY id DESC LIMIT 100"),
        }


@app.get("/api/events")
async def events(request: Request):
    async def stream():
        previous = None
        while not await request.is_disconnected():
            current = store.active_profile()
            with store.profile_scope(current), db() as conn:
                signature = [current, workflow.discovery_locks[current].locked(),
                             [(person["id"], person["label"]) for person in store.people()]]
                signature.extend(conn.execute(f"SELECT MAX(id),COUNT(*) FROM {table}").fetchone()[:]
                                 for table in ("events", "jobs", "emails", "companies", "resumes"))
            if signature != previous:
                yield "event: refresh\ndata: update\n\n"
                previous = signature
            else:
                yield ": heartbeat\n\n"
            await asyncio.sleep(2)
    return StreamingResponse(stream(), media_type="text/event-stream", headers={"X-Accel-Buffering": "no", "Cache-Control": "no-cache"})


@app.post("/api/settings")
def update_settings(payload: dict, request: Request):
    allowed = set(DEFAULTS) - {"agent"}
    if set(payload) - allowed:
        fail("Unknown settings.")
    for key, value in payload.items():
        if type(value) is not type(DEFAULTS[key]):
            fail(f"Invalid setting {key}.")
        if isinstance(value, list):
            if len(value) > 40 or any(not isinstance(item, str) or not item.strip() or len(item) > 120 for item in value):
                fail(f"Invalid list for {key}.")
            payload[key] = list(dict.fromkeys(item.strip() for item in value))
        if isinstance(value, str) and len(value) > 320:
            fail(f"Invalid setting {key}.")
    if any(not re.fullmatch(r"[a-zA-Z0-9_-]{1,80}", slug)
           for key in ("greenhouse", "lever", "ashby", "smartrecruiters") for slug in payload.get(key, [])):
        fail("Board slugs may contain letters, digits, hyphens and underscores.")
    if set(payload.get("types", [])) - {"internship", "full-time", "part-time"}:
        fail("Unknown opportunity type.")
    if payload.get("email") and not EMAIL.fullmatch(payload["email"]):
        fail("Invalid email address.")
    with db(True) as conn:
        previous = settings(conn)
        config = previous | payload
        bounds = {"daily_limit": (1, 100), "weekly_limit": (1, 500), "cooldown_days": (0, 365),
                  "reply_minutes": (1, 1440), "discovery_minutes": (1, 10080), "graduation": (0, 2200),
                  "experience_months": (-1, 720)}
        for name, (low, high) in bounds.items():
            if not low <= config[name] <= high or (name == "graduation" and 0 < config[name] < 1900):
                fail(f"{name} must be between {low} and {high}.")
        if config["mode"] not in {"manual", "semi", "autonomous"}:
            fail("Unknown operating mode.")
        try:
            ZoneInfo(config["timezone"])
            for key in ("window_start", "window_end"):
                if not re.fullmatch(r"\d{2}:\d{2}", config[key]):
                    raise ValueError
            if time.fromisoformat(config["window_start"]) >= time.fromisoformat(config["window_end"]):
                raise ValueError
        except (ValueError, ZoneInfoNotFoundError):
            fail("Set a valid timezone and a sending window that starts before it ends.")
        for key, value in payload.items():
            put(conn, key, value)
        if previous["mode"] == "autonomous" and config["mode"] != "autonomous":
            conn.execute("""UPDATE emails SET state='draft',scheduled_at=NULL,auto_queued=0,
                             last_error='Autonomous mode ended. Review and approve to queue.'
                            WHERE state='queued' AND auto_queued=1""")
        discovery.Matcher(config, discovery.signals(profile(conn))).rescore(conn)
    schedule(request.app.state.scheduler)
    event("Load User Preferences", "complete", "Settings updated.")
    return config


@app.post("/api/agent/{action}")
def control(action: str, tasks: BackgroundTasks):
    with db(True) as conn:
        config = settings(conn)
        if action == "discover":
            if config["agent"] == "stopped":
                fail("Start the agent to clear Emergency stop.")
            master = profile(conn)
            if not master:
                fail("Upload and verify a resume for this profile before running discovery.")
            signals = discovery.signals(master)
            if not (signals["roles"] or config["roles"]):
                fail("Add target roles in Settings so discovery can use your resume evidence for the right jobs.")
            if not (discovery.board_sources(config) or discovery.adzuna_enabled()):
                fail("Enable starter job boards or add a discovery source in Settings.")
            tasks.add_task(workflow.scan, True)
            return {"accepted": True}
        if action == "replies":
            if config["agent"] != "running" or not gmail.token_path().is_file():
                fail("Start the agent and connect Gmail first.")
            tasks.add_task(workflow.mail_tick, True)
            return {"accepted": True}
        actions = {"start": "running", "pause": "paused", "stop": "stopped"}
        if action not in actions:
            fail("Unknown action.", 404)
        target = actions[action]
        put(conn, "agent", target)
        if action == "stop":
            conn.execute("UPDATE emails SET state='draft',scheduled_at=NULL WHERE state='queued'")
    event("Scheduled Agent Start", "review" if action == "stop" else "complete", f"Agent {target}.")
    return {"agent": target}


@app.post("/api/jobs")
def create_job(value: JobIn):
    job = {key: val.strip() for key, val in value.model_dump().items()}
    if not job["title"] or not job["company"] or not workflow.valid_url(job["url"]):
        fail("Enter a title, company and valid HTTP(S) application URL.")
    if job["kind"] not in {"internship", "full-time", "part-time", "unknown"}:
        fail("Invalid opportunity type.")
    if job["work_mode"] not in job_fit.WORK_MODES:
        fail("Invalid work arrangement.")
    with db(True) as conn:
        config = settings(conn)
        job["source"] = "Manual"
        match = discovery.Matcher(config, discovery.signals(profile(conn))).measure(job)
        job_id = agents.save_job(conn, job, config, match)
        if not job_id:
            fail("This application URL is already tracked.", 409)
    event("Discover Opportunities", "complete", f"Added {job['title']} at {job['company']}.")
    return {"id": job_id}


@app.patch("/api/jobs/{job_id}")
def update_job(job_id: int, job: JobUpdate):
    if job.status not in STATUSES:
        fail("Invalid application status.")
    with db(True) as conn:
        ensure(conn, "jobs", job_id)
        conn.execute("UPDATE jobs SET status=? WHERE id=?", (job.status, job_id))
        if job.status in STATUSES[3:]:
            conn.execute("UPDATE jobs SET applied_at=COALESCE(applied_at,?) WHERE id=?", (now(), job_id))
        if "interview_at" in job.model_fields_set:
            conn.execute("UPDATE jobs SET interview_at=? WHERE id=?", (utc(job.interview_at), job_id))
        if job.interview_notes is not None:
            conn.execute("UPDATE jobs SET interview_notes=? WHERE id=?", (job.interview_notes, job_id))
    event("Update Dashboard", "complete", f"Opportunity {job_id}: {job.status}.")
    return {"updated": True}


class ResearchSource(BaseModel):
    url: str = Field(min_length=1, max_length=2000)
    note: str = Field(default="", max_length=500)


class ResumeRequest(BaseModel):
    sources: list[ResearchSource] = Field(default_factory=list, max_length=4)


@app.post("/api/jobs/{job_id}/specialized-resume")
def specialized_resume(job_id: int, value: ResumeRequest):
    sources = [source.model_dump() for source in value.sources]
    if any(not workflow.valid_url(source["url"]) for source in sources):
        fail("Research sources must be valid public HTTP or HTTPS links.")
    try:
        result = workflow.prepare(job_id, sources=sources, resume_only=True)
    except ValueError as exc:
        fail(str(exc))
    return resume(result["resume_id"])


@app.post("/api/jobs/{job_id}/prepare")
def prepare(job_id: int):
    try:
        return workflow.prepare(job_id)
    except ValueError as exc:
        fail(str(exc))


@app.post("/api/companies")
@app.put("/api/companies/{company_id}")
def save_company(value: CompanyIn, company_id: int | None = None):
    data = value.model_dump()
    for key, item in data.items():
        if isinstance(item, str):
            data[key] = item.strip()
    if not data["name"] or "\n" in data["name"] or "\n" in data["recruiter"] or "\r" in data["recruiter"]:
        fail("Provide a company name and single-line contact details.")
    if data["policy"] not in {"portal", "email"}:
        fail("Invalid application policy.")
    if (data["website"] and not workflow.valid_url(data["website"])) or (data["email"] and not EMAIL.fullmatch(data["email"])):
        fail("Invalid website or email address.")
    if data["verified"] and (not data["email"] or not workflow.valid_url(data["evidence"])):
        fail("A verified contact requires a recruiting email and a source URL.")
    with db(True) as conn:
        existing = conn.execute("SELECT id FROM companies WHERE name=?", (data["name"],)).fetchone()
        if existing and existing["id"] != company_id:
            fail("This company already exists in the directory.", 409)
        values = tuple(data.values())
        if company_id is None:
            company_id = conn.execute("""INSERT INTO companies(name,website,recruiter,email,evidence,verified,policy)
                                         VALUES (?,?,?,?,?,?,?) RETURNING id""", values).fetchone()[0]
        else:
            ensure(conn, "companies", company_id)
            conn.execute("UPDATE companies SET name=?,website=?,recruiter=?,email=?,evidence=?,verified=?,policy=? WHERE id=?",
                         (*values, company_id))
            conn.execute("""UPDATE emails SET state='draft',scheduled_at=NULL,
                               last_error='Company contact or email policy changed. Review before requeueing.'
                            WHERE job_id IN (SELECT id FROM jobs WHERE company_id=?) AND state='queued'
                            AND (? != 'email' OR ? = 0 OR recipient != ?)""",
                         (company_id, data["policy"], data["verified"], data["email"]))
            if data["policy"] == "email" and data["verified"]:
                conn.execute("""UPDATE emails SET recipient=? WHERE direction='out' AND state='draft'
                                AND job_id IN (SELECT id FROM jobs WHERE company_id=?)""", (data["email"], company_id))
    event("Verify Recruiter Contact", "complete" if data["verified"] else "review", data["name"])
    return {"id": company_id}


@app.post("/api/profile")
async def upload(file: UploadFile = File(...)):
    raw = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(raw) > MAX_UPLOAD_BYTES:
        fail("This resume is larger than 15 MB. Export a smaller file or paste your resume text.")
    filename = file.filename or ""
    try:
        result = await run_in_threadpool(extract_resume, filename, raw)
    except ResumeImportError as exc:
        fail(str(exc))
    except Exception as exc:
        logging.getLogger(__name__).warning("Resume import failed with %s", type(exc).__name__)
        fail("CareerPilot could not read this file. Try exporting it again, or paste your resume text.")
    return {"filename": filename[:300], "text": result}


class ProfileIn(BaseModel):
    filename: str = Field(max_length=300)
    text: str = Field(min_length=1, max_length=MAX_RESUME_TEXT)


@app.put("/api/profile")
def confirm(value: ProfileIn):
    if not value.text.strip():
        fail("Resume text is empty.")
    with db(True) as conn:
        master = value.model_dump() | {"verified_at": now()}
        put(conn, "profile", master)
        discovery.Matcher(settings(conn), discovery.signals(master)).rescore(conn)
    event("Match Master Resume", "complete", "Master resume verified.")
    return {"saved": True}


@app.get("/api/resumes/{resume_id}")
def resume(resume_id: int):
    with db() as conn:
        result = conn.execute("SELECT * FROM resumes WHERE id=?", (resume_id,)).fetchone()
    if not result:
        fail("Resume not found.", 404)
    return {key: result[key] for key in result.keys() if key != "review"} | {
        "matched": json.loads(result["matched"]), "review": json.loads(result["review"]),
    }


@app.get("/api/resumes/{resume_id}/{file_type}")
def export_resume(resume_id: int, file_type: str):
    media = {"pdf": "application/pdf", "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document"}
    if file_type not in media:
        fail("Choose PDF or DOCX.", 404)
    version = resume(resume_id)
    if version["review"]:
        if file_type not in version["review"]["exports"]:
            fail("This file did not pass the document text check.", 422)
        data = resume_review.formatted_file(version["tailored"], file_type)
    else:
        data = agents.resume_file(version["tailored"], file_type)
    return StreamingResponse(io.BytesIO(data), media_type=media[file_type],
                             headers={"Content-Disposition": f"attachment; filename=resume-{resume_id}.{file_type}"})


@app.patch("/api/emails/{email_id}")
def edit_email(email_id: int, value: EmailEdit):
    if "\r" in value.subject or "\n" in value.subject:
        fail("Subject must be a single line.")
    with db(True) as conn:
        if not conn.execute("UPDATE emails SET subject=?,body=? WHERE id=? AND direction='out' AND state='draft'",
                            (value.subject, value.body, email_id)).rowcount:
            fail("Only drafts can be edited.", 409)
    event("Compose Outreach Email", "complete", f"Draft {email_id} saved.")
    return {"saved": True}


@app.post("/api/emails/{email_id}/approve")
def approve(email_id: int, value: Approval):
    with db(True) as conn:
        config = settings(conn)
        if config["mode"] == "manual" or config["agent"] == "stopped":
            fail("Enable sending in Settings and clear Emergency stop first.")
        item = conn.execute("""SELECT e.state,e.recipient,c.policy,c.verified,c.email,j.eligibility FROM emails e
                            JOIN jobs j ON j.id=e.job_id JOIN companies c ON c.id=j.company_id WHERE e.id=?""",
                            (email_id,)).fetchone()
        if not item or item["state"] != "draft":
            fail("Only drafts can be approved.", 409)
        if item["policy"] != "email" or not item["verified"] or item["email"] != item["recipient"] or item["eligibility"] != "Eligible":
            fail("Approval requires an eligible job and a verified email permitted by the company.")
        conn.execute("UPDATE emails SET state='queued',scheduled_at=?,last_error='',auto_queued=0 WHERE id=?",
                     (utc(value.scheduled_at) or now(), email_id))
    event("Approval or Auto-Send Queue", "complete", f"Email {email_id} approved and queued.")
    return {"queued": True}


@app.post("/api/emails/{email_id}/cancel")
def cancel(email_id: int):
    with db(True) as conn:
        if not conn.execute("UPDATE emails SET state='draft',scheduled_at=NULL WHERE id=? AND state='queued'",
                            (email_id,)).rowcount:
            fail("Only queued emails can be returned to drafts.", 409)
    event("Approval or Auto-Send Queue", "review", f"Email {email_id} returned to drafts.")
    return {"cancelled": True}


@app.get("/api/export")
def export():
    from openpyxl import Workbook

    with db() as conn:
        jobs = rows(conn, JOB_QUERY + " ORDER BY j.id")
    columns = ("company", "title", "status", "location", "kind", "score", "eligibility", "url", "applied_at", "interview_at")
    book = Workbook()
    sheet = book.active
    sheet.title = "Applications"
    sheet.append(list(columns))
    for job in jobs:
        sheet.append([job[key] for key in columns])
        for cell in sheet[sheet.max_row]:
            if isinstance(cell.value, str):
                cell.data_type = "s"
    sheet.freeze_panes = "A2"
    sheet.auto_filter.ref = sheet.dimensions
    output = io.BytesIO()
    book.save(output)
    output.seek(0)
    return StreamingResponse(output, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                             headers={"Content-Disposition": "attachment; filename=careerpilot-applications.xlsx"})


def source_archive():
    source = os.getenv("CAREERPILOT_SOURCE")
    return Path(source) if source and Path(source).is_file() else None


@app.get("/source")
def download_source():
    source = source_archive()
    if not source:
        fail("Source archive unavailable.", 404)
    return FileResponse(source, media_type="application/zip", filename="CareerPilot-AI.zip")


if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")


@app.get("/")
def frontend():
    if not (DIST / "index.html").is_file():
        fail("Build the frontend first or run Vite in development mode.", 503)
    return FileResponse(DIST / "index.html")
