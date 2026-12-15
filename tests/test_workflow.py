import io
import tempfile
import unittest
from collections import Counter
from datetime import datetime, timezone
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient

from backend import discovery, gmail, job_fit, store, workflow
from backend.agents import assess, classify, tailor
from backend.main import app


class WorkflowTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        data = patch.object(store, "DATA", store.Path(self.temp.name))
        tokens = patch.object(gmail, "token_path", return_value=store.Path(self.temp.name) / "gmail-token.json")
        data.start()
        tokens.start()
        self.addCleanup(data.stop)
        self.addCleanup(tokens.stop)
        self.client = TestClient(app)
        self.client.__enter__()
        self.addCleanup(self.client.__exit__, None, None, None)
        research = patch("backend.resume_review.candidate_accounts", return_value=([], True))
        research.start()
        self.addCleanup(research.stop)


    def request(self, method, path, payload=None):
        response = self.client.request(method, "/api" + path, json=payload)
        self.assertLess(response.status_code, 300, response.text)
        return response.json()

    def job(self, slug="labs"):
        return {
            "title": "Python Developer", "company": "Example Labs", "location": "Chennai",
            "url": f"https://example.org/{slug}", "kind": "full-time",
            "description": "Python and SQL are essential. AWS experience preferred.",
        }

    def master(self):
        raw = b"Applicant\nProjects\n- Built static reports\n- Built Python and SQL reports\n"
        response = self.client.post("/api/profile", files={"file": ("resume.txt", raw, "text/plain")})
        self.assertEqual(response.status_code, 200, response.text)
        profile = response.json()
        self.request("PUT", "/profile", profile)
        return profile

    def verify_company(self):
        company = self.request("GET", "/state")["companies"][0]
        self.request("PUT", f"/companies/{company['id']}", {
            "name": company["name"], "recruiter": "Hiring Team", "email": "jobs@example.org",
            "evidence": "https://example.org/careers", "verified": True, "policy": "email",
        })

    def test_generic_training_programs_need_resume_evidence_and_keep_eligibility_checks(self):
        config = store.DEFAULTS | {"roles": ["Python Developer"], "experience_months": 0}
        resume = discovery.signals({"text": "Projects\n- Built and shipped a Python and FastAPI service."})
        matcher = discovery.Matcher(config, resume)
        job = self.job() | {"title": "Graduate Engineer Trainee", "source": "Greenhouse"}
        self.assertTrue(matcher.can_screen(job["title"]))
        self.assertFalse(matcher.measure(job)[3])
        match = matcher.assess(job | {"description": "Build applications with Python and FastAPI. Minimum 2 years of experience."})
        self.assertTrue(match[3])
        self.assertFalse(match[4]["recommended"])

    def test_training_path_requires_explicit_employment_evidence(self):
        from_posting = job_fit.training_path
        self.assertEqual(from_posting("Graduate Engineer Trainee", "unknown", "Paid training is provided.")["path"], "unstated")
        employee = from_posting("Graduate Engineer Trainee", "full-time", "Structured training. You are an employee from day one.")
        self.assertTrue(employee["training"])
        self.assertEqual(employee["path"], "employee")
        intern = from_posting("Data Science Intern", "internship", "Mentor-led sessions. On successful conversion to a permanent employee, pay increases.")
        self.assertTrue(intern["training"])
        self.assertEqual(intern["path"], "conditional")
        beginner = from_posting("AI Intern", "internship", "Mentor-led sessions. Prior AI or programming knowledge is helpful but not required.")
        self.assertTrue(beginner["beginner_quote"])
        self.assertFalse(from_posting("Junior Developer", "full-time", "No prior work experience is required.")["beginner_quote"])
        self.assertEqual(from_posting("AI Intern", "internship", "We do not offer a full-time offer or PPO.")["path"], "unstated")

    def test_resume_imports_native_and_scanned_pdf_pages(self):
        import pymupdf as fitz

        native_text = "Candidate Profile"
        scan_text = "Python Developer Resume"
        with fitz.open() as scan:
            scan_page = scan.new_page()
            scan_page.insert_text((72, 100), scan_text, fontsize=25)
            image = scan_page.get_pixmap(matrix=fitz.Matrix(2, 2)).tobytes("png")
        with fitz.open() as mixed:
            mixed.new_page().insert_text((72, 100), native_text, fontsize=20)
            image_page = mixed.new_page()
            image_page.insert_image(image_page.rect, stream=image)
            self.assertEqual(image_page.get_text(), "")
            raw = mixed.tobytes()
        response = self.client.post("/api/profile", files={"file": ("Resume.PDF", raw, "application/pdf")})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIn(native_text, response.json()["text"])
        self.assertIn(scan_text, response.json()["text"])

    def test_resume_import_reports_pdf_errors(self):
        import pymupdf as fitz

        response = self.client.post("/api/profile", files={"file": ("broken.pdf", b"truncated document")})
        self.assertEqual(response.status_code, 422)
        self.assertIn("could not be opened", response.json()["detail"])
        with fitz.open() as protected:
            protected.new_page().insert_text((72, 100), "Candidate Profile")
            raw = protected.tobytes(encryption=fitz.PDF_ENCRYPT_AES_256, user_pw="fixture", owner_pw="owner")
        response = self.client.post("/api/profile", files={"file": ("locked.pdf", raw)})
        self.assertEqual(response.status_code, 422)
        self.assertIn("password-protected", response.json()["detail"])

    def test_resume_imports_word_headers_and_tables_and_windows_text(self):
        from docx import Document

        document = Document()
        document.sections[0].header.paragraphs[0].text = "Candidate Name"
        document.add_heading("Experience")
        table = document.add_table(rows=1, cols=2)
        table.cell(0, 0).text = "Python"
        table.cell(0, 1).text = "SQL"
        raw = io.BytesIO()
        document.save(raw)
        response = self.client.post("/api/profile", files={"file": ("resume.docx", raw.getvalue())})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["text"], "Candidate Name\nExperience\nPython\nSQL")
        response = self.client.post("/api/profile", files={"file": ("resume.txt", "Café – Python".encode("cp1252"))})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["text"], "Café – Python")

    def test_portal_only_and_resume_facts(self):
        job_id = self.request("POST", "/jobs", self.job())["id"]
        self.assertEqual(self.client.post("/api/jobs", json=self.job()).status_code, 409)
        self.assertEqual(self.client.post(f"/api/jobs/{job_id}/prepare").status_code, 422)
        master = self.master()
        result = self.request("POST", f"/jobs/{job_id}/prepare")
        self.assertFalse(result["drafted"])
        version = self.request("GET", f"/resumes/{result['resume_id']}")
        self.assertEqual(Counter(version["tailored"].splitlines()), Counter(master["text"].splitlines()))
        self.assertNotIn("AWS", version["tailored"])
        self.assertTrue(self.client.get(f"/api/resumes/{result['resume_id']}/pdf").content.startswith(b"%PDF"))
        self.assertTrue(self.client.get(f"/api/resumes/{result['resume_id']}/docx").content.startswith(b"PK"))
        self.assertTrue(self.client.get("/api/export").content.startswith(b"PK"))

    def test_quota_delivery_and_reply(self):
        first = self.request("POST", "/jobs", self.job())["id"]
        second = self.request("POST", "/jobs", self.job("another"))["id"]
        self.master()
        self.verify_company()
        self.request("POST", "/settings", {"window_start": "00:00", "window_end": "23:59"})
        for job_id in (first, second):
            self.assertTrue(self.request("POST", f"/jobs/{job_id}/prepare")["drafted"])
        emails = self.request("GET", "/state")["emails"]
        self.assertEqual({item["state"] for item in emails}, {"draft"})
        first_email, second_email = sorted(item["id"] for item in emails)
        for email_id in (first_email, second_email):
            self.request("POST", f"/emails/{email_id}/approve", {})
        self.request("POST", "/agent/start")
        api = Mock()
        api.users().getProfile().execute.return_value = {"emailAddress": "applicant@example.org"}
        gmail.token_path().touch()
        with (
            patch.object(gmail, "service", return_value=api),
            patch.object(gmail, "send", return_value={"id": "sent", "threadId": "thread"}) as send,
            patch.object(gmail, "replies", return_value=[
                ("reply", "jobs@example.org", "Interview invitation", "Please schedule an interview.", False,
                 int(datetime.now(timezone.utc).timestamp() * 1000)),
            ]),
            patch.object(workflow, "window", return_value=True),
        ):
            workflow.mail_tick(check_replies=True)
            workflow.mail_tick(check_replies=True)
        send.assert_called_once()
        state = self.request("GET", "/state")
        states = {item["id"]: item for item in state["emails"]}
        self.assertEqual(states[first_email]["state"], "sent")
        self.assertEqual(states[second_email]["last_error"], "Company cooldown is active.")
        self.assertEqual(next(job for job in state["jobs"] if job["id"] == first)["status"], "Interview invited")
        self.assertEqual(len([item for item in state["emails"] if item["direction"] == "in"]), 1)
        self.request("POST", "/agent/stop")
        self.assertEqual(next(item for item in self.request("GET", "/state")["emails"] if item["id"] == second_email)["state"], "draft")

    def test_autonomous_queues_an_eligible_job(self):
        job_id = self.request("POST", "/jobs", self.job())["id"]
        self.master()
        self.verify_company()
        self.request("POST", "/settings", {"mode": "autonomous"})
        self.request("POST", f"/jobs/{job_id}/prepare")
        self.assertEqual(self.request("GET", "/state")["emails"][0]["state"], "queued")
        self.request("POST", "/settings", {"mode": "semi"})
        self.assertEqual(self.request("GET", "/state")["emails"][0]["state"], "draft")

    def test_resume_discovery_uses_the_active_candidate(self):
        self.master()
        self.request("POST", "/settings", {"starter_boards": False, "greenhouse": ["example"], "mode": "manual"})
        tech = self.job("python") | {"source": "Greenhouse"}
        design = self.job("design") | {"title": "Product Designer", "description": "Figma and prototyping",
                                        "source": "Greenhouse"}
        with patch("backend.agents.discover", return_value=iter([tech, design])):
            self.request("POST", "/agent/discover")
        own = self.request("GET", "/state")
        self.assertEqual(own["profile_id"], "default")
        self.assertEqual([job["title"] for job in own["jobs"]], ["Python Developer"])
        self.assertEqual(own["jobs"][0]["resume_matches"], ["python", "sql"])
        stages = {(event["step"], event["state"]) for event in own["discovery_flow"]}
        self.assertIn(("Discover Opportunities", "processing"), stages)
        self.assertIn(("Check Job Eligibility", "analyzing"), stages)
        self.assertIn(("Save Matching Opportunities", "complete"), stages)

        brother_id = self.request("POST", "/people", {"label": "Sibling"})["id"]
        self.request("POST", "/agent/start")
        self.request("POST", f"/people/{brother_id}/select")
        brother = self.request("GET", "/state")
        self.assertEqual(brother["settings"]["name"], "Sibling")
        self.assertEqual(brother["settings"]["roles"], [])
        self.assertEqual(brother["settings"]["agent"], "paused")
        self.assertIsNone(brother["profile"])
        self.assertFalse(brother["jobs"])
        stale = self.client.post("/api/jobs", headers={"X-CareerPilot-Profile": "default"}, json=self.job())
        self.assertEqual(stale.status_code, 409)
        self.assertEqual(self.client.get("/api/export?profile=default").status_code, 409)
        self.request("PUT", "/profile", {"filename": "sibling.txt", "text": "Candidate, Product Designer. Figma, prototypes and UX research."})
        self.request("POST", "/settings", {"starter_boards": False, "greenhouse": ["example"], "mode": "manual"})
        with patch("backend.agents.discover", return_value=iter([tech, design])):
            self.request("POST", "/agent/discover")
        brother = self.request("GET", "/state")
        self.assertEqual([job["title"] for job in brother["jobs"]], ["Product Designer"])
        self.request("POST", "/people/default/select")
        own = self.request("GET", "/state")
        self.assertEqual(own["settings"]["agent"], "paused")
        self.assertEqual(own["profile"]["filename"], "resume.txt")
        self.assertEqual([job["title"] for job in own["jobs"]], ["Python Developer"])

    def test_opportunity_regions_use_the_posting_location(self):
        cases = [
            ("Bengaluru", "Python Intern", "india"),
            ("Remote (India)", "Python Intern", "india"),
            ("Mysuru, Karnataka", "Python Intern", "india"),
            ("London, UK", "Python Intern", "overseas"),
            ("Hyderabad, Pakistan", "Python Intern", "overseas"),
            ("Remote - US", "Python Intern", "overseas"),
            ("Remote", "Python Intern (Remote — Canada)", "overseas"),
            ("Mumbai, India; Dubai, UAE", "Python Intern", "mixed"),
            ("Remote", "Python Intern", "unknown"),
            ("Remote APAC", "Python Intern", "unknown"),
            ("", "Python Intern", "unknown"),
        ]
        expected = {}
        for index, (location, title, region) in enumerate(cases):
            payload = self.job(f"region-{index}") | {"location": location, "title": title}
            self.request("POST", "/jobs", payload)
            expected[payload["url"]] = region
        jobs = self.request("GET", "/state")["jobs"]
        self.assertEqual({job["url"]: job["region"] for job in jobs}, expected)

    def test_experience_and_location_fit_in_opportunity_list(self):
        self.request("POST", "/settings", {"experience_months": 0, "locations": ["Bangalore", "Remote"], "graduation": 2027})
        listings = [
            ("requirements", "Bengaluru", "hybrid",
             "Requirements:\n0–2 years of experience.\nPreferred qualifications:\nAt least 3 years of Python experience preferred.\nGraduating in 2026–2028."),
            ("required", "Chennai", "onsite", "A minimum of 18 months of hands-on experience with SQL is required."),
            ("restricted", "Remote (US)", "remote", "No experience required."),
        ]
        for slug, location, mode, description in listings:
            self.request("POST", "/jobs", self.job(slug) | {
                "location": location, "work_mode": mode, "description": description,
            })
        jobs = {job["url"].rsplit("/", 1)[-1]: job for job in self.request("GET", "/state")["jobs"]}
        compatible = jobs["requirements"]
        self.assertEqual(compatible["experience_fit"]["minimum_months"], 0)
        self.assertEqual(compatible["experience_fit"]["preferred_months"], 36)
        self.assertEqual(compatible["location_fit"]["mode"], "hybrid")
        self.assertEqual(compatible["eligibility"], "Eligible")
        self.assertEqual(jobs["required"]["experience_fit"]["minimum_months"], 18)
        self.assertIn("Experience requirements", jobs["required"]["eligibility"])
        self.assertIn("Location needs review", jobs["restricted"]["eligibility"])
        self.request("POST", "/settings", {"experience_months": 20, "locations": ["Chennai"]})
        jobs = {job["url"].rsplit("/", 1)[-1]: job for job in self.request("GET", "/state")["jobs"]}
        self.assertEqual(jobs["required"]["eligibility"], "Eligible")

    def test_discovery_expands_to_multiple_markets_and_public_sources(self):
        from backend import discovery
        from backend.store import DEFAULTS
        import httpx

        resume = {"text": "Candidate Name\nProjects\n- Built Python and SQL reports."}
        matcher = discovery.Matcher(DEFAULTS | {"roles": ["Python Developer"], "locations": ["Chennai"]},
                                    discovery.signals(resume))
        with patch.dict("os.environ", {"ADZUNA_APP_ID": "test", "ADZUNA_APP_KEY": "test",
                                       "ADZUNA_COUNTRIES": "in,gb,us,invalid,gb"}):
            self.assertEqual(discovery.adzuna_queries(matcher),
                             [("Python Developer", "Chennai", "in"), ("Python Developer", "", "gb"),
                              ("Python Developer", "", "us")])

        def fetch(url, params=None):
            request = httpx.Request("GET", url)
            if params is not None:
                country = params.get("country", "gb")
                return httpx.Response(200, request=request, json={"content": [{
                    "id": country, "name": "Python Developer Intern", "location": {"country": country},
                    "releasedDate": "2026-12-10T10:00:00Z"
                }]})
            country = url.rsplit("/", 1)[-1]
            return httpx.Response(200, request=request, json={
                "id": country, "name": "Python Developer Intern", "active": True, "company": {"name": "Test Company"},
                "postingUrl": "https://example.org/opportunity/" + country,
                "location": {"country": country, "city": "Chennai" if country == "in" else "London"},
                "experienceLevel": {"label": "Entry Level"}, "typeOfEmployment": {"label": "Full-time"},
                "jobAd": {"sections": {"qualifications": {"text": "<p>Python and SQL.</p>"}}},
                "releasedDate": "2026-12-10T10:00:00Z",
            })

        with patch("backend.discovery.httpx.Client") as mocked:
            mocked.return_value.__enter__.return_value.get.side_effect = fetch
            postings = list(discovery.smartrecruiters("test", matcher))
        self.assertEqual({job["location"] for job in postings}, {"Chennai, India", "London, United Kingdom"})
        self.assertTrue(all(job["date_kind"] == "posted" and job["source"] == "SmartRecruiters" for job in postings))
        self.assertTrue(all(matcher.assess(job)[4]["required"] == ["python", "sql"] for job in postings))

    def test_title_tuning_adds_equivalent_and_evidence_backed_roles(self):
        from backend import discovery

        master = {"text": "Candidate\nProjects\n- Built Python services with Django and FastAPI.\n- Trained machine learning models with pandas and scikit-learn."}
        evidence = discovery.signals(master) | {"roles": []}
        matcher = discovery.Matcher(store.DEFAULTS | {
            "roles": ["Python Developer", "Machine Learning Intern"], "experience_months": 0,
        }, evidence)
        foundation = self.job() | {"source": "Greenhouse", "kind": "internship"}
        equivalent = foundation | {
            "title": "Applied Scientist Intern", "description": "Requirements:\nscikit-learn and pandas.\nNo experience required.",
        }
        adjacent = foundation | {
            "title": "Backend Engineer Intern", "description": "Requirements:\nDjango and FastAPI.\nNo experience required.",
        }
        unrelated = foundation | {
            "title": "Backend Engineer Intern", "description": "Requirements:\nJava and Spring Boot.",
        }
        senior = equivalent | {
            "title": "Applied Scientist Intern", "description": "Minimum 3 years of experience with machine learning and pandas.",
        }
        misleading = foundation | {
            "title": "Machine Learning Data Annotator", "description": "Entry-level role using Python and pandas.",
        }
        self.assertTrue(matcher.assess(equivalent)[4]["recommended"])
        self.assertIn("Equivalent title", matcher.assess(equivalent)[4]["match_reason"])
        self.assertTrue(matcher.assess(adjacent)[4]["recommended"])
        self.assertIn("Related Backend Developer", matcher.assess(adjacent)[4]["match_reason"])
        self.assertFalse(matcher.assess(unrelated)[3])
        self.assertFalse(matcher.assess(senior)[4]["recommended"])
        doctorate = equivalent | {"title": "Applied Scientist PhD Intern"}
        self.assertFalse(matcher.assess(doctorate)[4]["recommended"])
        self.assertEqual(matcher.assess(doctorate)[4]["required_degree"], "doctorate")
        self.assertFalse(matcher.assess(misleading)[3])

    def test_fresher_recommendations_use_projects_and_requirements(self):
        self.request("PUT", "/profile", {"filename": "candidate.txt", "text":
                     "Candidate Name\nEducation\nExpected graduation 2027\nProjects\n- Built Python and SQL reports.\nSkills\nCurrently learning AWS.\nNever used Tableau."})
        self.request("POST", "/settings", {"experience_months": 0, "starter_boards": False, "greenhouse": ["test"],
                                         "lever": ["test"], "ashby": ["test"], "roles": ["Python Developer"]})
        cases = [
            ("intern", "Junior Python Developer", "Requirements:\nPython and SQL.\n0–1 years of experience."),
            ("senior", "Senior Python Developer", "You need 4+ years building Python services."),
            ("unknown", "Python Developer", "Build Python reports and automate tasks."),
            ("gap", "Python Developer Intern", "Required qualifications:\nPython, AWS and Tableau."),
            ("noise", "HR Manager", "Exposure to Python is desirable."),
        ]

        def provider(name, board):
            if name != "greenhouse":
                return []
            return [self.job(slug) | {"title": title, "description": text, "source": "Greenhouse",
                     "source_date": "2026-12-09T10:00:00+00:00", "date_kind": "posted"} for slug, title, text in cases]

        with patch("backend.agents.discover", side_effect=provider) as fetch:
            self.request("POST", "/agent/discover")
        self.assertEqual(fetch.call_count, 3)
        state = self.request("GET", "/state")
        jobs = {job["url"].rsplit("/", 1)[-1]: job for job in state["jobs"]}
        self.assertEqual([key for key, item in jobs.items() if item["job_fit"]["recommended"]], ["intern"])
        self.assertEqual(jobs["senior"]["experience_fit"]["minimum_months"], 48)
        self.assertEqual(jobs["intern"]["date_kind"], "posted")
        self.assertEqual(jobs["gap"]["job_fit"]["missing"], ["tableau"])
        self.assertEqual(jobs["gap"]["job_fit"]["limited_evidence"], ["aws"])
        self.assertFalse(state["resumes"])
        self.assertFalse(state["emails"])

    def test_requested_specialized_resume_checks_sources_and_both_formats(self):
        master = self.master()
        job_id = self.request("POST", "/jobs", self.job() | {
            "company": "Google", "description": "Requirements:\nPython and SQL.\nUpload your resume in PDF format."
        })["id"]
        self.request("POST", "/settings", {"mode": "manual"})
        indexed = {"title": "An interview account", "url": "https://example.org/interview",
                   "kind": "Public candidate account", "note": "Use this practice example."}
        with patch("backend.resume_review.public_search", return_value=([indexed], True)):
            result = self.request("POST", f"/jobs/{job_id}/specialized-resume", {"sources": [
                {"url": "https://example.org/candidate", "note": "Discuss project benchmarks."}]})
        report = result["review"]
        self.assertEqual(Counter(result["tailored"].splitlines()), Counter(master["text"].splitlines()))
        self.assertEqual(len(report["checks"]), 4)
        self.assertEqual(report["recommended_exports"], ["pdf"])
        self.assertEqual(report["exports"], ["pdf", "docx"])
        self.assertTrue(any(source["kind"] == "Official careers guidance" for source in report["sources"]))
        self.assertIn(indexed, report["sources"])
        self.assertNotIn("Discuss project benchmarks", result["tailored"])
        self.assertTrue(self.client.get(f"/api/resumes/{result['id']}/pdf").content.startswith(b"%PDF"))
        self.assertTrue(self.client.get(f"/api/resumes/{result['id']}/docx").content.startswith(b"PK"))
        self.assertFalse(self.request("GET", "/state")["emails"])

    def test_reply_and_eligibility_rules(self):
        self.assertEqual(classify("Automatic reply", "Currently away"), "Awaiting response")
        self.assertEqual(classify("Application", "Unfortunately, we will not be moving forward."), "Rejected")
        self.assertEqual(classify("Invitation", "Would you like to schedule an interview?"), "Interview invited")
        self.assertNotEqual(assess(self.job() | {"title": "Senior Python Developer"}, store.DEFAULTS | {"experience": "Entry-level"})[1], "Eligible")
        original = "Projects\n- Built dashboards\n- Built Python and SQL apps"
        self.assertEqual(tailor(original, "Python and SQL")[0].splitlines()[1], "- Built Python and SQL apps")

    def test_experience_parser_distinguishes_unstated_zero_and_preferred(self):
        experience = job_fit.experience_requirements
        self.assertIsNone(experience("Build Python dashboards.")[0])
        self.assertIsNone(experience("Up to 2 years of experience with Python.")[0])
        self.assertEqual(experience("No prior work experience is required.")[0], 0)
        self.assertEqual(experience("Freshers can apply.")[0], 0)
        self.assertEqual(experience("AWS experience preferred.\n3 years of experience with Python.")[0], 36)
        self.assertIsNone(experience("Preferred qualifications:\n2 years with SQL.")[0])
        self.assertEqual(experience("Preferred qualifications:\n2 years with SQL.")[2], 24)
        self.assertEqual(experience("Minimum qualifications:\n18 months with SQL.")[0], 18)
        self.assertEqual(experience("Freshers can apply. Minimum 2 years of experience.")[0], 24)

    def test_freshers_column_uses_posting_evidence_and_checks_conflicts(self):
        self.request("POST", "/settings", {"experience_months": 0})
        cases = [
            ("Python Developer (Fresher)", "SQL is useful.", True),
            ("Software Engineer, New Grad", "No more than 18 months of professional experience.", True),
            ("Software Engineer, New Grad", "Minimum 6 months of experience. At most 2 years of experience.", False),
            ("Data Analyst (0–2 yrs)", "Build SQL reports.", True),
            ("Data Analyst", "Hiring freshers. One month of training.", True),
            ("Software Engineer", "Experience: 0 to 1 years.", True),
            ("Python Intern", "Freshers may also apply. 2 years of experience preferred.", True),
            ("Analytics Intern", "Six-month internship.", False),
            ("Software Developer", "No freshers. 0-2 years of experience.", False),
            ("Data Analyst - Freshers", "Minimum 1 year of professional experience required.", False),
            ("Data Analyst (2–4 years)", "Freshers welcome.", False),
            ("Senior Python Developer", "No prior experience required.", False),
            ("Junior Developer", "React experience not required.", False),
        ]
        for index, (title, description, _) in enumerate(cases):
            self.request("POST", "/jobs", self.job(str(index)) | {"title": title, "description": description})
        jobs = self.request("GET", "/state")["jobs"]
        self.assertEqual(len(jobs), len(cases))
        for job in jobs:
            expected = cases[int(job["url"].rsplit("/", 1)[-1])][2]
            fit = job["experience_fit"]
            self.assertIs(fit["accepts_freshers"], expected, job["title"])
            if expected:
                self.assertEqual(fit["minimum_months"], 0)
                self.assertTrue(fit["evidence"])

    def test_graduation_years_support_batch_wording_and_mixed_lists(self):
        self.request("POST", "/settings", {"graduation": 2027})
        blocked = self.request("POST", "/jobs", self.job("cohort") | {"description": "Open to 2026 batch only."})["id"]
        jobs = self.request("GET", "/state")["jobs"]
        job = next(item for item in jobs if item["id"] == blocked)
        self.assertEqual(job["job_fit"]["graduation_years"], [2026])
        self.assertIn("Graduation year needs review", job["eligibility"])
        self.assertEqual(job_fit.graduation_years("Class of 2024, 2026–2028."), (2024, 2026, 2027, 2028))
        self.assertTrue(job_fit.graduation_matches("Batch: 2027 or 2028.", 2027))


if __name__ == "__main__":
    unittest.main()
