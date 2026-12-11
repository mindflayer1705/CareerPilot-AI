import io
import os
import re
import unicodedata
from collections import Counter
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from xml.sax.saxutils import escape

import httpx

from . import agents, discovery, job_fit

CAREER_PAGES = {
    "airbnb": "https://careers.airbnb.com/",
    "inmobi": "https://www.inmobi.com/company/careers",
    "mindtickle": "https://jobs.lever.co/mindtickle",
    "notion": "https://www.notion.com/careers",
    "ramp": "https://ramp.com/careers",
    "stripe": "https://stripe.com/in/careers",
    "twilio": "https://jobs.twilio.com/careers",
    "zscaler": "https://www.zscaler.com/careers",
}
CAREER_GUIDES = {
    "google": ("Google’s hiring guide", "https://www.google.com/about/careers/applications/how-we-hire/",
               "Read the resume guidance and connect each listed skill to a project or role you can explain."),
    "microsoft": ("Microsoft’s hiring tips", "https://careers.microsoft.com/v2/global/en/hiring-tips",
                  "Use the role description to select examples. Prepare to explain your decisions and results."),
    "databricks": ("Databricks careers", "https://www.databricks.com/company/careers",
                   "Use the careers page and the job posting to confirm the team, office and application steps."),
}

SUBMISSION = re.compile(r"\b(?:upload|submit|attach|submission|format|accepted|files? only)\b", re.I)
RESUME_TERM = re.compile(r"\b(?:resume|résumé|cv)\b", re.I)
FILE_TYPE = re.compile(r"(?<!\w)(PDF|DOCX|DOC)(?!\w)", re.I)
BULLET = re.compile(r"^\s*[-•●▪]\s+")
DATA_LINE = re.compile(r"[\w%]+", re.UNICODE)
PUBLIC_SOURCE_LIMIT = 8


def external_url(value):
    try:
        parsed = urlsplit(value)
        return parsed.scheme in {"http", "https"} and bool(parsed.hostname) and parsed.username is None and parsed.password is None
    except (ValueError, TypeError):
        return False


def candidate_accounts(company):
    try:
        response = httpx.get("https://hn.algolia.com/api/v1/search",
                             params={"query": f"{company} interview", "tags": "story", "hitsPerPage": 15}, timeout=4)
        response.raise_for_status()
        sources = []
        name = re.compile(r"(?<!\w)" + re.escape(company) + r"(?!\w)", re.I)
        personal = re.compile(r"\b(?:how i|my (?:job|interview|application|resume)|i (?:got|interviewed|applied))\b", re.I)
        for hit in response.json().get("hits", []):
            title = agents.clean_html(hit.get("title"))
            url = hit.get("url") or ""
            if external_url(url) and name.search(title) and personal.search(title):
                sources.append({"title": title[:180], "url": url, "kind": "Public candidate account",
                                "note": "First-person title indexed by Hacker News. Check the author's account for context."})
        return sources[:3], True
    except (httpx.HTTPError, ValueError, TypeError, AttributeError):
        return [], False


def public_search(company, role):
    accounts, indexed = candidate_accounts(company)
    key = os.getenv("BRAVE_SEARCH_API_KEY")
    if not key:
        return accounts, indexed
    queries = [
        (f'"{company}" careers resume application file format hiring interview', "Indexed hiring guidance"),
        (f'"{company}" "{role}" how I got hired my resume interview experience LinkedIn', "Public candidate account"),
    ]
    sources, completed = [], True
    with httpx.Client(timeout=6) as client:
        for query, kind in queries:
            try:
                response = client.get("https://api.search.brave.com/res/v1/web/search",
                                      params={"q": query, "count": 5},
                                      headers={"Accept": "application/json", "X-Subscription-Token": key})
                response.raise_for_status()
                for item in response.json().get("web", {}).get("results", []):
                    if external_url(item.get("url", "")):
                        sources.append({"title": agents.clean_html(item.get("title"))[:180], "url": item["url"],
                                        "kind": kind, "note": agents.clean_html(item.get("description"))[:450]})
            except (httpx.HTTPError, ValueError, TypeError, AttributeError):
                completed = False
    return sources + accounts, completed or indexed


def research(job, supplied_sources):
    company, role = job["company"], job["title"]
    sources = [{"title": f"{company} job posting", "url": job["url"], "kind": "Job posting", "note": ""}]
    normalized = re.sub(r"\b(inc|corp|ltd|llc|limited|corporation)\b\.?$", "", company.lower()).strip(" .,")
    if normalized in CAREER_GUIDES:
        title, url, note = CAREER_GUIDES[normalized]
        sources.append({"title": title, "url": url, "kind": "Official careers guidance", "note": note})
    if normalized in CAREER_PAGES:
        sources.append({"title": company + " careers", "url": CAREER_PAGES[normalized],
                        "kind": "Official careers page", "note": "Confirm the opening and its application instructions."})
    if external_url(job.get("company_website", "")):
        sources.append({"title": company + " website", "url": job["company_website"],
                        "kind": "Company directory link", "note": ""})
    for source in supplied_sources:
        if external_url(source["url"]):
            sources.append({"title": urlsplit(source["url"]).hostname, "url": source["url"],
                            "kind": "Source you supplied", "note": source["note"]})
    indexed, searched = public_search(company[:140], role[:140])
    sources = list({source["url"]: source for source in reversed(sources + indexed)}.values())[::-1][:PUBLIC_SOURCE_LIMIT]
    formats, excluded, evidence = [], [], []
    max_pages = None
    for line in re.split(r"\n|[;•]|\.(?=\s+[A-Z])", job["description"]):
        if not RESUME_TERM.search(line):
            continue
        terms = list(FILE_TYPE.finditer(line))
        if terms and SUBMISSION.search(line):
            for term in terms:
                before = line[max(0, term.start() - 30):term.start()]
                after = line[term.end():term.end() + 35]
                denied = re.search(r"\b(?:no|do not (?:upload|attach|submit)|cannot accept|except|avoid)\s*$", before, re.I)
                denied = denied or re.match(r"\s*(?:files?\s+)?(?:are\s+|is\s+)?(?:not accepted|not allowed|not supported)", after, re.I)
                (excluded if denied else formats).append(term[0].lower())
            evidence.append(" ".join(line.split())[:270])
        limit = re.search(r"\b(?:one|1|two|2)[ -]pages?\b", line, re.I)
        if limit and re.search(r"\b(?:maximum|max|limit|at most|no more than|must|only)\b", line, re.I):
            number = 1 if re.search(r"\b(?:one|1)\b", limit[0], re.I) else 2
            max_pages = min(max_pages, number) if max_pages else number
            evidence.append(" ".join(line.split())[:270])
    return {
        "sources": sources,
        "search_completed": searched,
        "formats_in_posting": sorted(set(formats) - set(excluded)),
        "formats_excluded": sorted(set(excluded)), "page_limit": max_pages,
        "format_evidence": evidence[:3],
        "search_links": [
            {"title": "Employer application and resume guidance",
             "url": "https://www.google.com/search?" + urlencode({"q": f'"{company}" careers resume requirements hiring guide'})},
            {"title": "Public interview and resume accounts",
             "url": "https://www.google.com/search?" + urlencode({"q": f'"{company}" "{role}" how I got hired resume interview LinkedIn'})},
        ],
    }


def sections(content):
    chunks = [[]]
    names = ["header"]
    for line in content.splitlines():
        kind, _ = discovery.section_line(line)
        if kind:
            names.append(kind)
            chunks.append([])
        chunks[-1].append(line)
    return list(zip(names, chunks))


def arrange(original, job, early):
    order = {"education": 0, "skills": 1, "projects": 2, "internship": 3, "experience": 4}
    chunks = sections(original)
    if early and len(chunks) > 1:
        movable = [chunk for chunk in chunks if chunk[0] in order]
        ranked = iter(sorted(movable, key=lambda item: order[item[0]]))
        chunks = [next(ranked) if item[0] in order else item for item in chunks]
    lines = []
    for _, chunk in chunks:
        text, _ = agents.tailor("\n".join(chunk), job["title"] + "\n" + job["description"])
        lines.extend(text.splitlines())
    tailored = "\n".join(lines)
    if Counter(line for line in original.splitlines() if line.strip()) != Counter(
            line for line in tailored.splitlines() if line.strip()):
        raise ValueError("The draft changed a verified resume line. No file was saved.")
    return tailored


def document_lines(content):
    name = True
    for line in content.splitlines():
        line = line.strip()
        if not line:
            continue
        section, remainder = discovery.section_line(line)
        kind = "heading" if section and not remainder else "bullet" if BULLET.match(line) else "name" if name and not section else "body"
        yield kind, BULLET.sub("", line) if kind == "bullet" else line
        name = False


def formatted_file(content, file_type):
    output = io.BytesIO()
    if file_type == "docx":
        from docx import Document
        from docx.shared import Inches, Pt, RGBColor

        document = Document()
        page = document.sections[0]
        page.top_margin = page.bottom_margin = Inches(.62)
        page.left_margin = page.right_margin = Inches(.72)
        normal = document.styles["Normal"]
        normal.font.name = "Calibri"
        normal.font.size = Pt(11)
        normal.paragraph_format.space_after = Pt(5)
        for kind, line in document_lines(content):
            if kind == "heading":
                document.add_heading(line, level=1)
            elif kind == "name":
                run = document.add_paragraph().add_run(line)
                run.bold = True
                run.font.color.rgb = RGBColor.from_string("183653")
                run.font.size = Pt(22)
            else:
                document.add_paragraph(line, style="List Bullet" if kind == "bullet" else None)
        document.save(output)
    else:
        import reportlab
        from reportlab.lib.colors import HexColor
        from reportlab.lib.styles import ParagraphStyle
        from reportlab.lib.enums import TA_LEFT
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont
        from reportlab.platypus import Paragraph, SimpleDocTemplate

        fonts = Path(reportlab.__file__).parent / "fonts"
        for name, filename in (("CareerPilotBody", "Vera.ttf"), ("CareerPilotBold", "VeraBd.ttf")):
            if name not in pdfmetrics.getRegisteredFontNames():
                pdfmetrics.registerFont(TTFont(name, str(fonts / filename)))
        navy = HexColor("#173651")
        body = ParagraphStyle("resume-body", fontName="CareerPilotBody", fontSize=9.8, leading=14, spaceAfter=5,
                              alignment=TA_LEFT, textColor=HexColor("#152536"))
        styles = {
            "body": body,
            "name": ParagraphStyle("resume-name", parent=body, fontName="CareerPilotBold",
                                   fontSize=22, leading=27, spaceAfter=9, textColor=navy, keepWithNext=True),
            "heading": ParagraphStyle("resume-section", parent=body, fontName="CareerPilotBold", fontSize=10.8,
                                      spaceBefore=10, spaceAfter=5, textColor=navy, keepWithNext=True),
            "bullet": ParagraphStyle("resume-bullet", parent=body, leftIndent=14, bulletIndent=2),
        }
        paragraphs = [Paragraph(escape(line), styles[kind], bulletText="•" if kind == "bullet" else None)
                      for kind, line in document_lines(content)]
        SimpleDocTemplate(output, leftMargin=52, rightMargin=52, topMargin=42, bottomMargin=42).build(paragraphs)
    return output.getvalue()


def check_documents(content):
    import pymupdf
    from docx import Document

    def tokens(text):
        return "".join(DATA_LINE.findall(unicodedata.normalize("NFKC", text).casefold()))

    expected = tokens(content)
    docx = Document(io.BytesIO(formatted_file(content, "docx")))
    docx_passed = tokens(" ".join(paragraph.text for paragraph in docx.paragraphs)) == expected
    with pymupdf.open(stream=formatted_file(content, "pdf"), filetype="pdf") as pdf:
        pdf_passed = tokens(" ".join(page.get_text() for page in pdf)) == expected
        page_count = pdf.page_count
    return [file_type for file_type, passed in [("pdf", pdf_passed), ("docx", docx_passed)] if passed], page_count


def build(job, master, config, sources, report):
    matcher = discovery.Matcher(config, discovery.signals(master))
    details = matcher.assess(job)[4]
    report("Analyze Job Description", "analyzing", "Checking posting requirements and public employer guidance.")
    researched = research(job, sources)
    early = matcher.effective_config["experience_months"] == 0 or bool(
        job_fit.EARLY_CAREER.search(matcher.effective_config["experience"]))
    report("Generate Tailored Resume", "processing", "Drafting with verified resume text and relevant evidence first.")
    draft = arrange(master["text"], job, early) if config["tailoring"] else master["text"]
    report("Validate Resume Claims", "analyzing", "Checking source lines, requirement coverage, formatting and export readability.")
    export_types, page_count = check_documents(draft)
    if not export_types:
        raise ValueError("Neither export passed the text check. Review the verified resume text and try again.")
    matched = [item["skill"] for item in details["evidence"]]
    missing = details["missing"] + details["limited_evidence"]
    formats = researched["formats_in_posting"]
    permitted = (set(export_types) & set(formats) if formats else set(export_types)) - set(researched["formats_excluded"])
    page_limit = researched["page_limit"]
    if page_limit and page_count > page_limit:
        permitted.discard("pdf")
    layout_review = not formats or not permitted or (page_limit and page_count > page_limit) or (early and page_count > 2)
    length_note = f" The posting limits resumes to {page_limit} page(s)." if page_limit else ""
    reviews = [
        {"name": "Source facts", "status": "pass", "detail": "Every nonblank line matches the verified resume. Dates, metrics and claims were preserved."},
        {"name": "Role evidence", "status": "review" if missing or not matched else "pass",
         "detail": f"Matched: {', '.join(matched) or 'none found'}. Evidence to review: {', '.join(missing) or 'none flagged'}."},
        {"name": "Format and layout", "status": "review" if layout_review else "pass",
         "detail": f"Single-column layout, {page_count} PDF page(s). " + (
             "Posting mentions " + ", ".join(formats).upper() + ". Check the upload form for page or file limits."
             if formats else "The posting does not state an accepted resume file format. Check the upload form.") + length_note},
        {"name": "Export text check", "status": "pass" if len(export_types) == 2 else "review",
         "detail": "Readable text and order verified in " + ", ".join(export_types).upper() +
         (". An export that failed the text check is unavailable." if len(export_types) != 2 else ".")},
    ]
    coaching = []
    for item in details["evidence"][:3]:
        coaching.append(f"Prepare an example for {item['skill']}. Explain the task, your contribution, what you measured, and what you would improve.")
    for skill in missing[:4]:
        coaching.append(f"Review the posting’s expectation for {skill}. If you have real evidence, add it to your master resume. Otherwise build a small project you can explain.")
    if details["experience"]["status"] == "review":
        coaching.append(details["experience"]["summary"])
    for source in [item for item in researched["sources"] if item["kind"] == "Source you supplied" and item["note"]]:
        coaching.append(f"Check your source note against this team’s process: {source['note']}")
    coaching.append("Confirm the posting’s location, eligibility, deadline and submission instructions on the employer’s application page.")
    return draft, matched, researched | {"checks": reviews, "exports": export_types,
        "recommended_exports": [kind for kind in export_types if kind in permitted],
        "evidence": details["evidence"], "gaps": missing, "coaching": coaching}
