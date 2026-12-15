import json
import os
import re
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime, timezone
from functools import cached_property, lru_cache

import httpx
import pycountry

from . import agents, job_fit
from .store import rows

STARTER_BOARDS = {
    "greenhouse": ("stripe", "inmobi", "zscaler", "twilio", "databricks", "airbnb",
                   "mongodb", "gitlab", "elastic", "rubrik", "figma"),
    "lever": ("mindtickle", "outreach"),
    "ashby": ("ramp", "notion", "perplexity", "elevenlabs"),
    "smartrecruiters": ("BoschGroup", "NielsenIQ", "Eurofins"),
}

# Role families pair public search terms with skills that can be found in resume text.
ROLE_SKILLS = {
    "Generative AI Engineer": ("generative ai", "llm", "langchain", "rag", "hugging face", "prompt engineering", "vector databases"),
    "Machine Learning Engineer": ("machine learning", "deep learning", "pytorch", "tensorflow", "scikit-learn", "nlp", "computer vision"),
    "Data Scientist": ("data science", "statistics", "machine learning", "pandas", "numpy", "predictive modeling", "jupyter", "r programming"),
    "Data Analyst": ("data analysis", "sql", "excel", "tableau", "power bi", "dashboards"),
    "Data Engineer": ("etl", "data pipelines", "apache spark", "apache airflow", "dbt", "sql", "snowflake", "databricks"),
    "MLOps Engineer": ("mlops", "model deployment", "mlflow", "kubernetes", "docker", "model monitoring"),
    "Python Developer": ("python", "django", "flask", "fastapi"),
    "Frontend Developer": ("react", "javascript", "typescript", "angular", "vue", "css", "html"),
    "Backend Developer": ("rest api", "node.js", "spring boot", "django", "fastapi", "postgresql", "redis"),
    "Full Stack Developer": ("react", "typescript", "javascript", "node.js", "rest api", "django", "postgresql"),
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
SKILL_ALIASES = {"python3": "python", "python 3": "python", "scikit learn": "scikit-learn",
                 "sklearn": "scikit-learn", "powerbi": "power bi", "nodejs": "node.js",
                 "node js": "node.js", "reactjs": "react", "react.js": "react",
                 "postgres": "postgresql", "llms": "llm", "large language models": "llm",
                  "retrieval augmented generation": "rag", "amazon web services": "aws",
                 "spark": "apache spark", "airflow": "apache airflow", "data pipeline": "data pipelines",
                 "restful api": "rest api", "rest apis": "rest api"}
SKILL_TERMS = {skill for skills in ROLE_SKILLS.values() for skill in skills} | SKILL_ALIASES.keys()
SKILL_PATTERN = re.compile(r"(?<![\w+#])(" + "|".join(map(re.escape, sorted(SKILL_TERMS, key=lambda term: (-len(term), term))))
                           + r")(?![\w+#])", re.I)


ROLE_ALIASES = {
    "Machine Learning Engineer": r"machine learning(?: engineer| developer| intern| research| scientist| trainee| specialist|$)|ai[/ -]ml|ml engineer|ml intern|applied scientist",
    "Generative AI Engineer": r"generative ai|gen[ -]?ai|llm engineer|llm intern|applied ai|ai engineer|ai intern",
    "Data Scientist": r"data scien(?:ce|tist)|statistical analyst|applied data scientist",
    "Data Analyst": r"data analys(?:t|is)|data analytics|business intelligence|bi analyst|reporting analyst|mis analyst|analytics intern",
    "Data Engineer": r"data engineer(?:ing)?|etl developer|data pipeline engineer|analytics engineer",
    "MLOps Engineer": r"mlops|ml ops|model deployment engineer|machine learning platform engineer",
    "Python Developer": r"python (?:developer|engineer|software engineer|backend engineer|intern)",
    "Software Engineer": r"software (?:engineer(?:ing)?|developer|development engineer|development intern|intern)|sde(?: i)?",
    "Frontend Developer": r"front[ -]?end (?:developer|engineer|intern)|ui developer|web frontend",
    "Backend Developer": r"back[ -]?end (?:developer|engineer|intern)|server[ -]side developer|api developer",
    "Full Stack Developer": r"full[ -]?stack (?:developer|engineer|intern)",
    "QA Engineer": r"qa (?:engineer|analyst|intern)|quality assurance|software tester|software testing",
    "DevOps Engineer": r"devops (?:engineer|intern)|site reliability engineer|platform engineer",
}
ROLE_PATTERNS = {role: re.compile(r"(?<!\w)(?:" + pattern + r")(?!\w)", re.I)
                 for role, pattern in ROLE_ALIASES.items()}
RELATED_ROLES = {
    "Python Developer": {"Backend Developer", "Full Stack Developer"},
    "Software Engineer": {"Backend Developer", "Frontend Developer", "Full Stack Developer", "QA Engineer"},
    "Data Analyst": {"Data Engineer", "Data Scientist"},
    "Data Scientist": {"Machine Learning Engineer", "Data Analyst", "Data Engineer"},
    "Machine Learning Engineer": {"Data Scientist", "Generative AI Engineer", "MLOps Engineer"},
    "Generative AI Engineer": {"Machine Learning Engineer", "MLOps Engineer"},
    "Backend Developer": {"Python Developer", "Full Stack Developer"},
    "Frontend Developer": {"Full Stack Developer"},
}


def title_families(value):
    return {role for role, pattern in ROLE_PATTERNS.items() if pattern.search(value)}


DEGREES = {
    "bachelor’s": re.compile(r"(?<!\w)(?:bachelor(?:s|[’']s)?|b\.e\.?|b\.tech\.?|b\.sc\.?|b\.s\.?|undergraduate)(?!\w)", re.I),
    "master’s": re.compile(r"(?<!\w)(?:master(?:s|[’']s)?|m\.e\.?|m\.tech\.?|m\.sc\.?|m\.s\.?|mba)(?!\w)", re.I),
    "doctorate": re.compile(r"(?<!\w)(?:ph\.?d\.?|doctorate|doctoral)(?!\w)", re.I),
}
DEGREE_LEVEL = {degree: index for index, degree in enumerate(DEGREES, start=1)}


def degrees_mentioned(text):
    return {degree for degree, pattern in DEGREES.items() if pattern.search(text)}


@lru_cache(maxsize=1024)
def degree_requirement(title, description):
    title_degrees = degrees_mentioned(title)
    if title_degrees:
        return min(title_degrees, key=DEGREE_LEVEL.get)
    minimums = []
    for line in re.split(r"\n|(?<!\d)\.(?=\s+[A-Z]|$)", description):
        degrees = degrees_mentioned(line)
        if (degrees and not job_fit.PREFERRED.search(line) and
                re.search(r"\b(?:required|must|currently enrolled|currently pursuing|eligib|working towards|minimum)\b",
                          line, re.I)):
            minimums.append(min(degrees, key=DEGREE_LEVEL.get))
    return max(minimums, key=DEGREE_LEVEL.get, default="")


SECTION_NAMES = {
    "summary": ("summary", "profile", "objective", "career objective", "professional summary", "about me"),
    "education": ("education", "academic background", "academic qualifications"),
    "experience": ("experience", "work experience", "professional experience", "employment", "work history"),
    "internship": ("internships", "internship experience", "internship"),
    "projects": ("projects", "personal projects", "academic projects", "selected projects", "project experience"),
    "skills": ("skills", "technical skills", "skills and abilities", "core competencies", "technologies"),
    "training": ("coursework", "training", "certifications", "certificates", "certifications and training", "courses"),
    "other": ("publications", "leadership", "volunteering", "interests", "activities", "achievements", "languages"),
}
SECTIONS = {name: category for category, names in SECTION_NAMES.items() for name in names}
EVIDENCE_LEVELS = {"listed": 1, "training": 1, "project": 2, "work": 3}
LEARNING = re.compile(r"\b(?:currently learning|learning to use|beginner in|basics of|familiar with|exposure to|intro(?:duction)? to)\b", re.I)
NEGATIVE = re.compile(r"\b(?:no (?:prior )?experience (?:with|in)|never used|unfamiliar with|no knowledge of|do not know)\b", re.I)
APPLIED = re.compile(r"\b(?:built|created|implemented|analyzed|developed|trained|designed|automated|deployed|engineered|project|portfolio|used)\b", re.I)
EARLY_SIGNAL = re.compile(r"\b(?:entry[- ]level|freshers?|junior|intern(?:ship)?|graduate trainee|trainee|apprentice|new grad(?:uate)?|early careers?|student|recent graduates?)\b", re.I)
GENERAL_PROGRAM = re.compile(
    r"^(?:(?:graduate|engineering|engineer|technical|technology|it)\s+){1,3}(?:trainee|apprentice)"
    r"(?:\s*[-–:,(].*|\s*)$|^(?:trainee|apprentice)\s*[-–:]\s*(?:it|technology|engineering)$", re.I,
)
BENEFIT = re.compile(r"^(?:about (?:us|the company)|benefits|perks|our culture|what we offer|equal opportunity)$", re.I)


def skills_in(text):
    return {SKILL_ALIASES.get(match, match) for raw in SKILL_PATTERN.findall(text) if (match := raw.lower())}


def section_line(line):
    heading, separator, content = line.strip().partition(":")
    kind = SECTIONS.get(re.sub(r"[^a-z ]", "", heading.lower()).strip())
    return kind, content.strip() if separator else ""


def signals(master):
    text = master["text"] if master else ""
    evidence = {}
    sections = set()
    graduation = None
    degrees = set()
    explicit_roles = set()
    section = ""
    for raw in text.splitlines():
        line = raw.strip(" -•●▪\t")
        if not line:
            continue
        kind, content = section_line(line)
        if kind:
            section = kind
            sections.add(kind)
            line = content
        if not line:
            continue
        if section == "education":
            degrees.update(degrees_mentioned(line))
        if section in {"education", "summary"} or re.search(r"graduat|expected", line, re.I):
            year = re.search(r"\b(?:expected|class of|graduat(?:ing|ion)(?: year)?(?: in)?)[^0-9]{0,16}(20\d{2})\b", line, re.I)
            if year:
                graduation = int(year[1])
        for clause in re.split(r"[;•]|[.!?]\s+(?=[A-Z])", line):
            if NEGATIVE.search(clause):
                continue
            for role in ROLE_SKILLS:
                if section not in {"education", "training", "skills"} and re.search(
                        r"(?<!\w)" + re.escape(role) + r"s?(?!\w)", clause, re.I):
                    explicit_roles.add(role)
            if LEARNING.search(clause) or section == "training":
                level = "training"
            elif section in {"experience", "internship"}:
                level = "work"
            elif section == "projects" or APPLIED.search(clause):
                level = "project"
            else:
                level = "listed"
            for skill in skills_in(clause):
                previous = evidence.get(skill)
                if not previous or EVIDENCE_LEVELS[previous["level"]] < EVIDENCE_LEVELS[level]:
                    evidence[skill] = {"level": level, "source": section or "resume", "quote": clause.strip()[:180]}
    candidates = []
    for role, clues in ROLE_SKILLS.items():
        overlap = set(clues) & evidence.keys()
        applied = sum(EVIDENCE_LEVELS[evidence[skill]["level"]] >= 2 for skill in overlap)
        explicit = role in explicit_roles
        if explicit or (applied and (len(overlap) >= 2 or role == "Python Developer")) or len(overlap) >= 3:
            candidates.append((4 * explicit + 2 * applied + len(overlap), role))
    candidates.sort(key=lambda item: (-item[0], item[1]))
    return {"roles": [item[1] for item in candidates[:8]], "skills": sorted(evidence), "evidence": evidence,
            "sections": sorted(sections), "graduation": graduation, "degrees": sorted(degrees, key=DEGREE_LEVEL.get)}


@lru_cache(maxsize=1024)
def requirements(description):
    required, preferred, mentioned, clues = set(), set(), set(), []
    section = ""
    for raw in re.split(r"\n|[;•●]|(?<!\d)\.(?=\s+[A-Z]|$)", description):
        line = " ".join(raw.split()).strip(" -")
        if not line:
            continue
        header, colon, value = line.partition(":")
        if BENEFIT.fullmatch(header):
            section = "skip"
        elif len(header) < 64 and (colon or not skills_in(header)):
            if job_fit.PREFERRED.search(header):
                section = "preferred"
            elif re.fullmatch(r"(?:basic |minimum |required )?qualifications|(?:minimum )?requirements|what you(?:'ll| will) (?:need|bring)|eligibility|must haves?", header, re.I):
                section = "required"
            elif re.fullmatch(r"responsibilities|what you(?:'ll| will) do|about the role", header, re.I):
                section = ""
        if section == "skip":
            continue
        content = value.strip() if colon and len(header) < 64 and (
            job_fit.PREFERRED.search(header) or job_fit.REQUIRED.search(header) or header.lower().endswith("qualifications")
        ) else line
        terms = skills_in(content)
        optional = (bool(job_fit.PREFERRED.search(content)) and not job_fit.MANDATORY.search(content)
                    or bool(re.search(r"\bnot required\b", content, re.I)))
        mandatory = not optional and (job_fit.MANDATORY.search(content) or
                                      section == "required" and not re.search(r"\b(?:one of|either|or)\b", content, re.I))
        mandatory = mandatory and not re.search(r"\b(?:one of|either|or)\b", content, re.I)
        if mandatory:
            required.update(terms)
        elif optional or section == "preferred":
            preferred.update(terms)
        else:
            mentioned.update(terms)
        if len(clues) < 12 and (mandatory or section == "required" or (colon and content and job_fit.REQUIRED.search(header))
                or re.search(r"\b(?:authori[sz]ation|eligible to work|visa sponsorship|currently enrolled|degree required|class of|graduat|deadline|relocation|certification required)", content, re.I)):
            if content and content not in clues:
                clues.append(content[:240])
    return {"required": sorted(required), "preferred": sorted(preferred - required),
            "mentioned": sorted(mentioned - required - preferred), "conditions": clues}


def source_date(value):
    if not value:
        return ""
    try:
        stamp = datetime.fromtimestamp(value / 1000, timezone.utc) if isinstance(value, (int, float)) else datetime.fromisoformat(value)
        stamp = stamp.replace(tzinfo=timezone.utc) if stamp.tzinfo is None else stamp.astimezone(timezone.utc)
        return stamp.isoformat(timespec="seconds") if 2000 <= stamp.year <= datetime.now(timezone.utc).year + 1 else ""
    except (ValueError, TypeError, OverflowError, OSError):
        return ""


@dataclass
class Matcher:
    config: dict
    resume: dict

    @cached_property
    def roles(self):
        return list(dict.fromkeys([*self.config["roles"], *self.resume["roles"]]))

    @cached_property
    def effective_config(self):
        config = self.config | {"roles": self.roles, "graduation": self.config["graduation"] or self.resume["graduation"] or 0}
        if not config["experience"] and config["experience_months"] < 0:
            if config["graduation"] >= datetime.now(timezone.utc).year or (
                    "experience" not in self.resume["sections"] and "education" in self.resume["sections"]):
                config["experience"] = "Fresher"
        return config

    @cached_property
    def role_families(self):
        return {role: title_families(role) for role in self.roles}

    def role_alignment(self, title, job_skills=None):
        target_roles = title_families(title)
        candidate_roles = set().union(*self.role_families.values())
        shared = sorted(candidate_roles & target_roles)
        if shared:
            literal = agents.role_match(title, self.roles)
            if literal >= .80:
                return literal, "Target title match"
            return .90, f"Equivalent title for {shared[0]}"

        custom = agents.role_match(title, [role for role, families in self.role_families.items() if not families])
        if custom >= .80:
            return custom, "Target title match"

        adjacent = set().union(*(RELATED_ROLES.get(role, set()) for role in candidate_roles)) & target_roles
        for role in sorted(adjacent):
            proof = {skill for skill in ROLE_SKILLS[role]
                     if self.resume["evidence"].get(skill, {}).get("level") in {"project", "work"}}
            if job_skills is not None:
                proof &= job_skills
            if len(proof) >= 2:
                return .68, f"Related {role} opening with evidence in {', '.join(sorted(proof)[:3])}"
        return min(custom, .64), ""

    def title_fit(self, title):
        return self.role_alignment(title)[0]

    @cached_property
    def early_profile(self):
        config = self.effective_config
        return config["experience_months"] == 0 or bool(job_fit.EARLY_CAREER.search(config["experience"]))

    def can_screen(self, title):
        return self.title_fit(title) >= .65 or (self.early_profile and bool(GENERAL_PROGRAM.search(title)))

    def assess(self, job):
        title = job["title"]
        config = self.effective_config
        needed = requirements(job["description"])
        evidence = self.resume["evidence"]
        words = set(needed["required"] + needed["preferred"] + needed["mentioned"]) | skills_in(title)
        matches = sorted(words & evidence.keys(), key=lambda skill: (-EVIDENCE_LEVELS[evidence[skill]["level"]], skill))
        applied = [skill for skill in matches if EVIDENCE_LEVELS[evidence[skill]["level"]] >= 2]
        missing = sorted(set(needed["required"]) - evidence.keys())
        undersupported = sorted(set(needed["required"]) & evidence.keys() - set(applied))
        role_fit, match_reason = self.role_alignment(title, words)
        if role_fit < .65 and self.early_profile and GENERAL_PROGRAM.search(title):
            for role in sorted(set().union(*self.role_families.values())):
                overlap = words & set(ROLE_SKILLS[role]) & evidence.keys()
                used = sorted(skill for skill in overlap if evidence[skill]["level"] in {"project", "work"})
                if len(used) >= 2:
                    role_fit, match_reason = .67, f"Training program with evidence in {', '.join(used[:3])}"
                    break
        relevant = role_fit >= .65
        eligibility_experience = job_fit.experience(job, config)
        early_role = bool(EARLY_SIGNAL.search(title) or re.search(r"\b(?:engineer|developer|analyst) i\b|\bassociate (?:software engineer|developer|analyst)\b", title, re.I) or (
            job["kind"] == "internship" or eligibility_experience["minimum_months"] == 0
            or re.search(r"\b(?:freshers? welcome|new graduates?|recent graduates?|no experience required|entry[- ]level role)\b",
                         job["description"], re.I)))
        reasons = []
        required_degree = degree_requirement(title, job["description"])
        candidate_degrees = degrees_mentioned(config["degree"]) | set(self.resume["degrees"])
        if required_degree and (not candidate_degrees or
                max(DEGREE_LEVEL[degree] for degree in candidate_degrees) < DEGREE_LEVEL[required_degree]):
            reasons.append(f"Posting asks for a {required_degree} degree or program")
        if self.early_profile and not early_role and job["source"] != "Manual":
            reasons.append("Entry-level hiring is not stated")
        if missing and self.resume["skills"]:
            reasons.append("Required skills not evidenced in the resume")
        if undersupported and job["source"] != "Manual":
            reasons.append("Some required skills are listed without project or work evidence")
        if job["source"] != "Manual" and not matches:
            reasons.append("No matching skills found in the resume")
        base, eligibility = agents.assess(job, config, role_score=role_fit if self.roles else None,
                                          experience_fit=eligibility_experience)
        if reasons:
            eligibility = "; ".join(([eligibility] if eligibility != "Eligible" else []) + reasons)
        score = round(base * .65 + min(35, sum(EVIDENCE_LEVELS[evidence[skill]["level"]] * 3 for skill in matches))
                      - min(20, len(missing) * 5))
        details = needed | {"missing": missing, "limited_evidence": undersupported,
                            "evidence": [{"skill": skill, **evidence[skill]} for skill in matches[:12]],
                            "career_level": "Early career" if early_role else "Level unspecified",
                            "experience": eligibility_experience, "match_reason": match_reason, "required_degree": required_degree,
                            "graduation_years": job_fit.graduation_years(job["description"]),
                            "training": job_fit.training_path(title, job["kind"], job["description"]),
                            "recommended": relevant and eligibility == "Eligible"}
        if eligibility_experience["senior_title"] or (eligibility_experience["minimum_months"] or 0) >= 24:
            details["career_level"] = "Experienced"
        return max(0, score), eligibility, matches, relevant, details

    def measure(self, job):
        return self.assess(job)[:4]

    def rescore(self, conn):
        for job in rows(conn, "SELECT * FROM jobs"):
            score, eligibility, matches, _ = self.measure(job)
            conn.execute("UPDATE jobs SET score=?,eligibility=?,resume_matches=? WHERE id=?",
                         (score, eligibility, json.dumps(matches), job["id"]))


def board_sources(config):
    return [(provider, board) for provider in STARTER_BOARDS
            for board in dict.fromkeys([*config[provider], *(STARTER_BOARDS[provider] if config["starter_boards"] else ())])]


def smartrecruiters(board, matcher):
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", board):
        raise ValueError("Invalid SmartRecruiters board slug")
    url = f"https://api.smartrecruiters.com/v1/companies/{board}/postings"
    terms = list(dict.fromkeys(re.sub(r"\b(?:internship|intern|junior|entry level|graduate)\b", "", role, flags=re.I).strip()
                              for role in matcher.roles))
    terms = [term for term in terms if term][:4]
    if matcher.early_profile and terms:
        terms = list(dict.fromkeys([*terms, "graduate trainee", "apprentice", "intern"]))
    if not terms:
        return

    with httpx.Client(timeout=10) as client:
        def request(params):
            response = client.get(url, params=params)
            response.raise_for_status()
            return response.json()["content"]

        independent = [{"q": term, "limit": 100} | ({"country": "in"} if india else {})
                       for term in terms for india in (True, False)]
        samples = {"india": {}, "overseas": {}}
        with ThreadPoolExecutor(max_workers=4) as queries:
            for listings in queries.map(request, independent):
                for item in listings:
                    posting_id = str(item.get("id", ""))
                    country = (item.get("location") or {}).get("country", "").lower()
                    if re.fullmatch(r"[a-zA-Z0-9-]{1,80}", posting_id) and country and matcher.can_screen(item["name"]):
                        samples["india" if country == "in" else "overseas"][posting_id] = item

            def detail(item):
                response = client.get(f"{url}/{item['id']}")
                if response.status_code in {404, 410}:
                    return None
                response.raise_for_status()
                post = response.json()
                if post.get("active") is False:
                    return None
                country_code = (post.get("location") or {}).get("country", "").upper()
                country = pycountry.countries.get(alpha_2=country_code)
                place = post.get("location") or {}
                sections = (post.get("jobAd") or {}).get("sections") or {}
                section_names = (("jobDescription", "Responsibilities"), ("qualifications", "Qualifications"),
                                 ("additionalInformation", "Additional information"))
                description = "\n".join(
                    f"{label}:\n{text}" for key, label in section_names
                    if (text := agents.clean_html((sections.get(key) or {}).get("text")))
                )
                level = (post.get("experienceLevel") or {}).get("label", "")
                if re.search(r"entry|internship|graduate", level, re.I):
                    description = "Entry-level role (employer listing metadata).\n" + description
                return {
                    "company": (post.get("company") or {}).get("name") or board, "title": post["name"],
                    "url": post.get("postingUrl") or post.get("applyUrl") or "",
                    "location": ", ".join(filter(None, (place.get("city"), place.get("region"), country.name if country else country_code))),
                    "kind": agents.kind_for(post["name"], (post.get("typeOfEmployment") or {}).get("label", "")),
                    "work_mode": "remote" if place.get("remote") else "unknown",
                    "description": description[:20000], "source": "SmartRecruiters",
                    "source_date": source_date(post.get("releasedDate")), "date_kind": "posted",
                }

            # Keep each search balanced so a large domestic or overseas board cannot consume the detail budget.
            def priority(row):
                stated = (row.get("experienceLevel") or {}).get("label", "")
                title = row["name"]
                early_signal = bool(EARLY_SIGNAL.search(title) or re.search(r"entry|internship|graduate", stated, re.I))
                return (matcher.early_profile and bool(job_fit.PLACEMENT_TITLE.search(title)),
                        matcher.early_profile and early_signal, matcher.title_fit(title), source_date(row.get("releasedDate")))

            shortlist = [item for group in samples.values()
                         for item in sorted(group.values(), key=priority, reverse=True)[:16]]
            for posting in queries.map(detail, shortlist):
                if posting:
                    yield posting


ADZUNA_COUNTRY_CODES = {"at", "au", "be", "br", "ca", "ch", "de", "es", "fr", "gb", "in", "it",
                        "mx", "nl", "nz", "pl", "sg", "us", "za"}


def adzuna_enabled():
    return bool(os.getenv("ADZUNA_APP_ID") and os.getenv("ADZUNA_APP_KEY"))


def adzuna_queries(matcher):
    if not adzuna_enabled():
        return []
    markets = os.getenv("ADZUNA_COUNTRIES") or os.getenv("ADZUNA_COUNTRY", "in")
    countries = list(dict.fromkeys(code.strip().lower() for code in markets.split(",")))
    countries = [code for code in countries if code in ADZUNA_COUNTRY_CODES]
    locations = matcher.config["locations"][:3] or [""]
    return [(role, location, country) for country in countries[:6] for role in matcher.roles[:4]
            for location in (locations if country == "in" else [""])]


def adzuna(role, location, country="in"):
    if country not in ADZUNA_COUNTRY_CODES:
        raise ValueError("Unsupported Adzuna country.")
    country_name = pycountry.countries.get(alpha_2=country.upper()).name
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
        if country_name.casefold() not in place.casefold():
            place = ", ".join(filter(None, [place, country_name]))
        yield {"company": (posting.get("company") or {}).get("display_name") or "Company undisclosed",
               "title": title, "url": posting["redirect_url"], "location": place,
               "kind": agents.kind_for(title, (posting.get("contract_time") or "").replace("_", "-")),
               "description": agents.clean_html(posting.get("description"))[:20000], "source": "Adzuna",
               "source_date": source_date(posting.get("created")), "date_kind": "listed"}
