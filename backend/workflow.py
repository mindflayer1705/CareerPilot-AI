import json
import uuid
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, time, timedelta, timezone
from threading import Lock
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

import httpx

from . import agents, discovery, gmail
from .store import JOB_QUERY, PROFILE_SCOPE, active_profile, db, event, now, profile, put, rows, settings

discovery_locks = defaultdict(Lock)
mail_lock = Lock()


def valid_url(value):
    try:
        parsed = urlparse(value)
        return (not any(char.isspace() or char == chr(92) for char in value)
                and parsed.scheme in {"http", "https"} and bool(parsed.hostname)
                and parsed.username is None and parsed.password is None)
    except ValueError:
        return False


def prepare(job_id):
    run = uuid.uuid4().hex
    try:
        with db() as conn:
            current_profile = profile(conn)
            current_job = conn.execute(JOB_QUERY + " WHERE j.id=?", (job_id,)).fetchone()
            current_config = settings(conn)
        chosen_line = ""
        if current_profile and current_job:
            event("Analyze Job Description", "analyzing",
                  f"{current_job['title']} · {len(current_job['description'])} description characters.", run)
        if (current_profile and current_job and current_config["mode"] != "manual"
                and current_config["agent"] != "stopped" and current_job["verified"]
                and current_job["policy"] == "email" and current_job["eligibility"] == "Eligible"):
            chosen_line = agents.outreach_line(current_profile["text"], current_job["description"])
        with db(True) as conn:
            config, master = settings(conn), profile(conn)
            record = conn.execute(JOB_QUERY + " WHERE j.id=?", (job_id,)).fetchone()
            if not record:
                raise ValueError("Opportunity not found.")
            job = dict(record)
            if config["mode"] == "manual" or config["agent"] == "stopped":
                raise ValueError("Enable semi-autonomous or autonomous mode and clear Emergency stop first.")
            if not master:
                raise ValueError("Upload and verify your master resume first.")
            if conn.execute("SELECT 1 FROM emails WHERE job_id=? AND direction='out' AND state IN ('draft','queued','sending','uncertain','sent')", (job_id,)).fetchone():
                raise ValueError("This opportunity already has an active outreach email.")
            original = master["text"]
            tailored, matches = agents.tailor(original, job["description"])
            if not config["tailoring"]:
                tailored = original
            resume_id = conn.execute("""
                INSERT INTO resumes(job_id,original,tailored,matched,created_at) VALUES (?,?,?,?,?) RETURNING id
            """, (job_id, original, tailored, json.dumps(matches), now())).fetchone()[0]
            drafted = job["policy"] == "email" and job["verified"] and job["recruiter_email"] and job["eligibility"] == "Eligible"
            if drafted:
                subject, body, matches = agents.email_copy(job, config, tailored)
                if chosen_line and chosen_line in master["text"]:
                    body = body.replace("I’ve attached", f"One relevant item from my resume is “{chosen_line}”\n\nI’ve attached", 1)
                queue_state = "queued" if config["mode"] == "autonomous" else "draft"
                conn.execute("""INSERT INTO emails(job_id,resume_id,recipient,subject,body,state,created_at,scheduled_at,auto_queued)
                                VALUES (?,?,?,?,?,?,?,?,?)""",
                             (job_id, resume_id, job["recruiter_email"], subject, body, queue_state, now(),
                              now() if queue_state == "queued" else None, queue_state == "queued"))
            if job["status"] in {"Discovered", "Resume Prepared", "Ready to Apply"}:
                conn.execute("UPDATE jobs SET status=? WHERE id=?",
                             ("Ready to Apply" if drafted else "Resume Prepared", job_id))
        for step, state, detail in [
            ("Check Job Eligibility", "complete" if job["eligibility"] == "Eligible" else "review", job["eligibility"]),
            ("Check Duplicate Applications", "complete", f"No active outreach for opportunity {job_id}."),
            ("Verify Recruiter Contact", "complete" if job["verified"] else "review", job["evidence"] or "No verified address."),
            ("Company Application Policy", "complete", job["policy"]),
            ("Analyze Job Description", "complete", job["title"]),
            ("Match Master Resume", "complete", ", ".join(matches) or "No keyword matches."),
            ("Generate Tailored Resume", "complete", f"Resume version {resume_id}"),
            ("Validate Resume Claims", "complete", "Source lines preserved."),
        ]:
            event(step, state, detail, run)
        if drafted:
            event("Compose Outreach Email", "complete", subject, run)
            event("Approval or Auto-Send Queue", "complete" if queue_state == "queued" else "review",
                  "Queued within sending rules." if config["mode"] == "autonomous" else "Approval required.", run)
        else:
            event("Save ATS Application Link", "review", job["url"], run)
        event("Update Dashboard", "complete", f"Prepared {job['title']}.", run)
        return {"resume_id": resume_id, "drafted": bool(drafted)}
    except ValueError as exc:
        event("Approval or Auto-Send Queue", "review", str(exc), run)
        raise


def scan(force=False):
    discovery_lock = discovery_locks[PROFILE_SCOPE.get()]
    if not discovery_lock.acquire(blocking=False):
        return
    run = uuid.uuid4().hex
    try:
        with db() as conn:
            config, master = settings(conn), profile(conn)
        if PROFILE_SCOPE.get() != active_profile() or config["agent"] == "stopped" or (not force and config["agent"] != "running"):
            return
        if not master:
            event("Match Master Resume", "review", "Upload and verify a master resume to start discovery.", run)
            return
        matcher = discovery.Matcher(config, discovery.signals(master))
        if not (matcher.roles or matcher.resume["skills"]):
            event("Match Master Resume", "review", "No search roles or skills found. Set target roles in Settings.", run)
            return
        event("Scheduled Agent Start", "processing", "Manual discovery" if force else "Scheduled discovery", run)
        event("Load User Preferences", "complete", f"{config['mode']} mode", run)
        event("Match Master Resume", "complete", ", ".join(matcher.resume["roles"] or matcher.resume["skills"])
              or "Searching with the profile’s configured target roles.", run)
        sources = [(f"{provider}/{board}", agents.discover, (provider, board))
                   for provider, board in discovery.board_sources(config)]
        sources.extend((f"Adzuna · {role} · {location or 'Any location'}", discovery.adzuna, (role, location))
                       for role, location in discovery.adzuna_queries(matcher))
        event("Discover Opportunities", "processing", f"Searching {len(sources)} job sources and queries.", run)
        found, failures, postings = [], 0, {}

        def fetch(lookup, arguments):
            return list(lookup(*arguments))

        with ThreadPoolExecutor(max_workers=6) as executor:
            pending = {executor.submit(fetch, provider, args): label for label, provider, args in sources}
            for task in as_completed(pending):
                try:
                    for job in task.result():
                        if valid_url(job["url"]):
                            postings.setdefault(job["url"], job)
                except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
                    failures += 1
                    status = f"HTTP {exc.response.status_code}" if isinstance(exc, httpx.HTTPStatusError) else type(exc).__name__
                    event("Discover Opportunities", "failed", f"{pending[task]}: {status}.", run)

        event("Discover Opportunities", "review" if failures else "complete",
              f"Fetched {len(postings)} unique listings. {failures} source errors.", run)
        event("Check Job Eligibility", "analyzing", f"Checking experience, graduation and location on {len(postings)} listings.", run)
        for job in postings.values():
            match = matcher.measure(job)
            if match[3]:
                found.append((job, match))
        found.sort(key=lambda item: (-item[1][0], item[0]["title"], item[0]["url"]))
        event("Save Matching Opportunities", "processing", "Saving matched roles and review notes.", run)
        with db(True) as conn:
            ids, eligible = [], []
            for job, match in found:
                new_id = agents.save_job(conn, job, config, match)
                if new_id:
                    ids.append(new_id)
                    if match[1] == "Eligible":
                        eligible.append(new_id)
            # A resume or settings edit during a network scan wins over the scan snapshot.
            latest = discovery.Matcher(settings(conn), discovery.signals(profile(conn)))
            if latest != matcher:
                latest.rescore(conn)
                eligible = [job_id for job_id in eligible if conn.execute(
                    "SELECT eligibility FROM jobs WHERE id=?", (job_id,)).fetchone()[0] == "Eligible"]
        event("Discover Opportunities", "review" if failures or not sources else "complete",
              f"{len(ids)} new matches from {len(sources)} sources and queries. {failures} source errors.", run)
        event("Check Job Eligibility", "complete", f"{len(eligible)} of {len(ids)} new roles match all configured preferences. Others remain available for review.", run)
        event("Save Matching Opportunities", "complete", f"{len(ids)} new roles saved.", run)
        event("Check Duplicate Applications", "complete", "Existing application URLs skipped.", run)
        if config["mode"] != "manual":
            for job_id in eligible:
                if PROFILE_SCOPE.get() != active_profile():
                    break
                try:
                    prepare(job_id)
                except ValueError:
                    continue
        event("Update Dashboard", "complete", f"{len(ids)} jobs added.", run)
    finally:
        discovery_lock.release()


def window(instant, config):
    local = instant.astimezone(ZoneInfo(config["timezone"]))
    current_time = local.time()
    return time.fromisoformat(config["window_start"]) <= current_time < time.fromisoformat(config["window_end"])


def sent_limits(conn, config, company_id, instant):
    zone = ZoneInfo(config["timezone"])
    local = instant.astimezone(zone)
    monday = local.date() - timedelta(days=local.weekday())
    cutoff = instant - timedelta(days=config["cooldown_days"])
    day_count, week_count = 0, 0
    for row in conn.execute("""SELECT COALESCE(e.sent_at,e.scheduled_at) AS stamp,j.company_id
                               FROM emails e JOIN jobs j ON j.id=e.job_id
                               WHERE e.state IN ('sent','sending','uncertain') AND e.direction='out'"""):
        if not row["stamp"]:
            continue
        sent = datetime.fromisoformat(row["stamp"])
        sent_date = sent.astimezone(zone).date()
        day_count += sent_date == local.date()
        week_count += monday <= sent_date <= local.date()
        if row["company_id"] == company_id and sent >= cutoff:
            return "Company cooldown is active."
    if day_count >= config["daily_limit"]:
        return "Daily sending limit reached."
    if week_count >= config["weekly_limit"]:
        return "Weekly sending limit reached."
    return ""


def record_sent(email_id, result):
    with db(True) as conn:
        conn.execute("UPDATE emails SET state='sent',sent_at=?,provider_id=?,thread_id=?,last_error='' WHERE id=?",
                     (now(), result["id"], result["threadId"], email_id))
        conn.execute("""UPDATE jobs SET status='Application Sent',applied_at=(SELECT sent_at FROM emails WHERE id=?)
                        WHERE id=(SELECT job_id FROM emails WHERE id=?)""", (email_id, email_id))
    event("Send Email", "complete", f"Email {email_id} sent.")
    event("Update Application Database", "complete", f"Saved Gmail thread {result['threadId']}.")


def mail_tick(check_replies=False):
    if not gmail.token_path().is_file() or not mail_lock.acquire(blocking=False):
        return
    try:
        if PROFILE_SCOPE.get() != active_profile():
            return
        with db() as conn:
            config = settings(conn)
            needed = conn.execute("""SELECT 1 FROM emails WHERE state IN ('queued','uncertain','sending')
                                     OR (? AND state='sent' AND thread_id IS NOT NULL) LIMIT 1""", (check_replies,)).fetchone()
        if config["agent"] != "running" or not needed:
            return
        api = gmail.service()
        address = api.users().getProfile(userId="me").execute()["emailAddress"]
        if config["email"] and config["email"].casefold() != address.casefold():
            event("Send Email", "review", "The connected Gmail account does not match the candidate email in Settings.")
            return
        with db(True) as conn:
            nonce_row = conn.execute("SELECT value FROM config WHERE key='mail_nonce'").fetchone()
            nonce = json.loads(nonce_row[0]) if nonce_row else uuid.uuid4().hex
            if not nonce_row:
                put(conn, "mail_nonce", nonce)
            previous = rows(conn, "SELECT id FROM emails WHERE state IN ('sending','uncertain')")
        for item in previous:
            found = gmail.find_sent(api, item["id"], nonce)
            if found:
                record_sent(item["id"], found)
        while True:
            instant = datetime.now(timezone.utc)
            with db(True) as conn:
                config = settings(conn)
                if config["agent"] != "running" or config["mode"] == "manual" or not window(instant, config):
                    break
                queued = rows(conn, """SELECT e.*,r.tailored,j.company_id,j.eligibility,c.policy,c.verified,c.email
                                     FROM emails e JOIN resumes r ON r.id=e.resume_id JOIN jobs j ON e.job_id=j.id
                                     JOIN companies c ON j.company_id=c.id
                                     WHERE e.state='queued' AND e.scheduled_at<=? ORDER BY e.scheduled_at,e.id""", (now(),))
                item = None
                for candidate in queued:
                    reason = ""
                    if (candidate["policy"] != "email" or not candidate["verified"]
                            or candidate["recipient"] != candidate["email"] or candidate["eligibility"] != "Eligible"):
                        reason = "Eligibility, email permission or verified contact changed."
                        conn.execute("UPDATE emails SET state='draft',last_error=? WHERE id=?", (reason, candidate["id"]))
                        continue
                    reason = sent_limits(conn, config, candidate["company_id"], instant)
                    conn.execute("UPDATE emails SET last_error=? WHERE id=?", (reason, candidate["id"]))
                    if not reason:
                        item = candidate
                        conn.execute("UPDATE emails SET state='sending',scheduled_at=? WHERE id=?", (now(), item["id"]))
                        break
            if not item:
                break
            try:
                event("Send Email", "processing", f"Sending email {item['id']}.")
                result = gmail.send(api, item, address, nonce)
                record_sent(item["id"], result)
            except Exception as exc:
                with db(True) as conn:
                    conn.execute("UPDATE emails SET state='uncertain',last_error=? WHERE id=?",
                                 ("Delivery unconfirmed. Gmail Sent will be checked before any status change.", item["id"]))
                event("Send Email", "review", f"Email {item['id']} delivery unconfirmed ({type(exc).__name__}).")
        if check_replies:
            sync_replies(api, address)
    except Exception as exc:
        event("Monitor Recruiter Replies" if check_replies else "Send Email", "failed",
              f"Gmail request failed ({type(exc).__name__}). Check Gmail credentials and connectivity.")
    finally:
        mail_lock.release()


def sync_replies(api, address):
    event("Monitor Recruiter Replies", "processing", "Checking tracked Gmail threads.")
    with db() as conn:
        threads = rows(conn, "SELECT job_id,thread_id,sent_at FROM emails WHERE state='sent' AND thread_id IS NOT NULL")
    count = 0
    for thread in threads:
        try:
            messages = list(gmail.replies(api, thread["thread_id"], address))
        except Exception as exc:
            event("Monitor Recruiter Replies", "failed", f"Thread check failed ({type(exc).__name__}).")
            continue
        for message_id, sender, subject, body, automatic, timestamp in messages:
            received = datetime.fromtimestamp(timestamp / 1000, timezone.utc)
            if thread["sent_at"] and received < datetime.fromisoformat(thread["sent_at"]) - timedelta(seconds=15):
                continue
            state = agents.classify(subject, body, automatic)
            with db(True) as conn:
                saved = conn.execute("""INSERT INTO emails(job_id,direction,recipient,subject,body,state,created_at,provider_id,thread_id)
                    VALUES (?,'in',?,?,?,?,?,?,?) ON CONFLICT(provider_id) DO NOTHING RETURNING id""",
                    (thread["job_id"], sender, subject, body, state, received.isoformat(), message_id, thread["thread_id"])).fetchone()
                if not saved:
                    continue
                if state not in {"Awaiting response", "Application acknowledged"}:
                    conn.execute("UPDATE jobs SET status=? WHERE id=?", (state, thread["job_id"]))
                else:
                    conn.execute("UPDATE jobs SET status=? WHERE id=? AND status IN ('Application Sent','Awaiting response','Application acknowledged')",
                                 (state, thread["job_id"]))
            count += 1
            event("Classify Response", "review" if state == "Manual review" else "complete", state)
    event("Monitor Recruiter Replies", "complete", f"{count} new replies.")
    if count:
        event("Update Dashboard", "complete", f"{count} replies added.")
