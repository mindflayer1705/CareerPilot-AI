import json
import os
import re
from dataclasses import dataclass

import httpx

from . import agents
from .store import rows

STARTER_BOARDS = {
    "greenhouse": ("stripe", "inmobi", "zscaler", "twilio", "databricks", "airbnb"),
    "lever": ("mindtickle",),
}

# Role families pair public search terms with skills that can be found in resume text.
ROLE_SKILLS = {
    "Machine Learning Engineer": ("machine learning", "deep learning", "pytorch", "tensorflow", "scikit-learn", "nlp", "computer vision"),
    "Data Scientist": ("data science", "statistics", "machine learning", "pandas", "numpy", "predictive modeling"),
    "Data Analyst": ("data analysis", "sql", "excel", "tableau", "power bi", "dashboards"),
    "Python Developer": ("python", "django", "flask", "fastapi"),
    "Frontend Developer": ("react", "javascript", "typescript", "angular", "vue", "css", "html"),
    "Backend Developer": ("rest api", "node.js", "spring boot", "django", "fastapi", "postgresql", "redis"),
    "Software Engineer": ("software development", "java", "c++", "c#", "golang", "algorithms", "git"),
    "DevOps Engineer": ("kubernetes", "terraform", "docker", "jenkins", "ci/cd", "aws", "azure"),
    "Cybersecurity Analyst": ("cybersecurity", "siem", "splunk", "incident response", "security operations"),
    "QA Engineer": ("selenium", "playwright", "test automation", "cypress", "quality assurance", "manual testing"),
    "Product Designer": ("ux research", "ui design", "figma", "wireframes", "prototyping", "design systems"),
    "Graphic Designer": ("illustrator", "photoshop", "typography", "branding", "graphic design"),
    "Digital Marketing Specialist": ("seo", "google analytics", "google ads", "content marketing", "digital marketing"),
    "Accountant": ("bookkeeping", "taxation", "tally", "financial statements", "reconciliation"),
    "Financial Analyst": ("financial modeling", "forecasting", "valuation", "budgeting", "financial analysis"),
    "Recruiter": ("talent acquisition", "recruitment", "sourcing", "onboarding", "human resources"),
    "Mechanical Engineer": ("solidworks", "autocad", "mechanical design", "ansys", "manufacturing"),
    "Civil Engineer": ("revit", "structural analysis", "surveying", "civil engineering", "construction"),
    "Operations Coordinator": ("supply chain", "logistics", "inventory management", "procurement", "operations management"),
    "Sales Associate": ("lead generation", "salesforce", "crm", "sales", "business development"),
    "Customer Support Specialist": ("customer support", "customer service", "zendesk", "troubleshooting", "technical support"),
    "Content Writer": ("copywriting", "editing", "technical writing", "content writing", "content strategy"),
}
SKILL_TERMS = sorted({skill for skills in ROLE_SKILLS.values() for skill in skills})
SKILL_PATTERN = re.compile(r"(?<![\w+#])(" + "|".join(map(re.escape, sorted(SKILL_TERMS, key=len, reverse=True)))
                           + r")(?![\w+#])", re.I)


def skills_in(text):
    return {match.lower() for match in SKILL_PATTERN.findall(text)}


def signals(master):
    text = master["text"] if master else ""
    skills = skills_in(text)
    candidates = []
    for role, clues in ROLE_SKILLS.items():
        explicit = bool(re.search(r"(?<!\w)" + re.escape(role) + r"s?(?!\w)", text, re.I))
        overlap = len(skills.intersection(clues))
        if explicit or overlap >= 2 or (role == "Python Developer" and "python" in skills):
            candidates.append((3 * explicit + overlap, role))
    candidates.sort(key=lambda item: (-item[0], item[1]))
    return {"roles": [item[1] for item in candidates[:6]], "skills": sorted(skills)}


def location_match(job, config):
    def normalize(text):
        return text.casefold().replace("bengaluru", "bangalore").replace("gurugram", "gurgaon")

    place = normalize(job["location"])
    if not config["locations"]:
        return True
    return any(re.search(r"(?<!\w)" + re.escape(normalize(value)) + r"(?!\w)", place)
               for value in config["locations"])


@dataclass
class Matcher:
    config: dict
    resume: dict

    @property
    def roles(self):
        return list(dict.fromkeys([*self.config["roles"], *self.resume["roles"]]))

    def measure(self, job):
        job_title = job["title"]
        matches = sorted(skills_in(job_title + "\n" + job["description"]).intersection(self.resume["skills"]))
        title_matches = skills_in(job_title).intersection(matches)
        explicit_roles = self.config["roles"]
        preference_fit = agents.role_match(job_title, explicit_roles)
        inferred_fit = agents.role_match(job_title, self.resume["roles"])
        # Common skills appearing somewhere in a long description do not make the role relevant.
        role_fit = max(preference_fit, inferred_fit)
        relevant = role_fit >= .65 or bool(title_matches)
        effective = self.config | {"roles": self.roles}
        base, eligibility = agents.assess(job, effective, location=location_match(job, self.config))
        if self.resume["roles"] or self.resume["skills"]:
            if job["source"] != "Manual" and not (matches or inferred_fit >= .65):
                detail = "Resume match needs review"
                eligibility = detail if eligibility == "Eligible" else f"{eligibility}; {detail}"
            score = round(base * .8 + min(20, len(matches) * 5 + 5 * bool(title_matches)))
        else:
            score = base
        return score, eligibility, matches, relevant

    def rescore(self, conn):
        for job in rows(conn, "SELECT * FROM jobs"):
            score, eligibility, matches, _ = self.measure(job)
            conn.execute("UPDATE jobs SET score=?,eligibility=?,resume_matches=? WHERE id=?",
                         (score, eligibility, json.dumps(matches), job["id"]))


def board_sources(config):
    return [(provider, board) for provider in STARTER_BOARDS
            for board in dict.fromkeys([*config[provider], *(STARTER_BOARDS[provider] if config["starter_boards"] else ())])]


def adzuna_enabled():
    return bool(os.getenv("ADZUNA_APP_ID") and os.getenv("ADZUNA_APP_KEY"))


def adzuna_queries(matcher):
    if not adzuna_enabled():
        return []
    roles = list(dict.fromkeys([*matcher.resume["roles"], *matcher.config["roles"]]))
    locations = matcher.config["locations"][:3] or [""]
    return [(role, location) for role in roles[:4] for location in locations]


def adzuna(role, location):
    country = os.getenv("ADZUNA_COUNTRY", "in").lower()
    if country not in {"at", "au", "be", "br", "ca", "ch", "de", "es", "fr", "gb", "in", "it",
                       "mx", "nl", "nz", "pl", "sg", "us", "za"}:
        raise ValueError("Unsupported Adzuna country.")
    params = {"app_id": os.environ["ADZUNA_APP_ID"], "app_key": os.environ["ADZUNA_APP_KEY"],
              "results_per_page": 30, "what": role}
    if location and location.casefold() != "remote":
        params["where"] = location
    elif location:
        params["what"] += " remote"
    response = httpx.get(f"https://api.adzuna.com/v1/api/jobs/{country}/search/1", params=params, timeout=12)
    response.raise_for_status()
    for posting in response.json()["results"]:
        title = agents.clean_html(posting["title"])
        place = (posting.get("location") or {}).get("display_name", "")
        yield {"company": (posting.get("company") or {}).get("display_name") or "Company undisclosed",
               "title": title, "url": posting["redirect_url"], "location": place,
               "kind": agents.kind_for(title, (posting.get("contract_time") or "").replace("_", "-")),
               "description": agents.clean_html(posting.get("description"))[:20000], "source": "Adzuna"}
