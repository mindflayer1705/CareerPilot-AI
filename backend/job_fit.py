import re
from functools import lru_cache

import pycountry

WORK_MODES = {"remote": "Remote", "hybrid": "Hybrid", "onsite": "On-site", "unknown": "Unspecified"}
CITY_ALIASES = {"bengaluru": "bangalore", "gurugram": "gurgaon", "new delhi": "delhi"}
INDIA_LOCATIONS = (
    "andhra pradesh", "ahmedabad", "assam", "bangalore", "bhubaneswar", "chandigarh", "chennai",
    "coimbatore", "delhi", "faridabad", "gandhinagar", "ghaziabad", "goa", "greater noida",
    "gujarat", "gurgaon", "gwalior", "hyderabad", "indore", "jaipur", "kanpur", "karnataka",
    "kerala", "kochi", "kolkata", "lucknow", "maharashtra", "mangalore", "mohali", "mumbai",
    "mysore", "mysuru", "nagpur", "navi mumbai", "noida", "odisha", "patna", "pune", "punjab",
    "rajkot", "rajasthan", "surat", "tamil nadu", "telangana", "thane", "thiruvananthapuram",
    "trivandrum", "uttar pradesh", "vadodara", "varanasi", "vijayawada", "visakhapatnam",
    "vizag", "west bengal", "agartala", "agra", "ajmer", "amritsar", "arunachal pradesh",
    "aurangabad", "bareilly", "bihar", "bhopal", "chhattisgarh", "cuttack", "dehradun", "dhanbad",
    "durgapur", "guntur", "guwahati", "haryana", "himachal pradesh", "hubballi", "imphal",
    "jabalpur", "jammu", "jamshedpur", "jharkhand", "jodhpur", "jalandhar",
    "kashmir", "kohima", "kota", "ladakh", "ludhiana", "madhya pradesh", "madurai", "manipur",
    "meghalaya", "meerut", "mizoram", "nagaland", "nashik", "puducherry", "pondicherry",
    "raipur", "ranchi", "salem", "shillong", "shimla", "sikkim", "srinagar", "tiruchirappalli",
    "tirupati", "tripura", "udaipur", "ujjain", "uttarakhand", "warangal",
)
OVERSEAS_CITIES = (
    "abu dhabi", "amsterdam", "atlanta", "auckland", "austin", "barcelona", "beijing", "berlin",
    "boston", "brussels", "chicago", "copenhagen", "doha", "dubai", "dublin", "frankfurt",
    "helsinki", "hong kong", "jakarta", "kuala lumpur", "lisbon", "london", "los angeles",
    "madrid", "manila", "melbourne", "montreal", "moscow", "munich", "new york", "oslo", "ottawa",
    "paris", "riyadh", "rome", "são paulo", "sao paulo", "san francisco", "san jose", "seattle", "seoul", "shanghai",
    "stockholm", "sydney", "taipei", "tokyo", "toronto", "vancouver", "warsaw", "zurich",
)


def place_pattern(places):
    words = sorted({place.casefold() for place in places}, key=lambda word: (-len(word), word))
    return re.compile(r"(?<!\w)(?:" + "|".join(map(re.escape, words)) + r")(?!\w)")


INDIA_CITY_OR_STATE = place_pattern(INDIA_LOCATIONS)
FOREIGN_CITY = place_pattern(OVERSEAS_CITIES)
FOREIGN_COUNTRY = place_pattern({
    name for country in pycountry.countries if country.alpha_2 != "IN"
    for name in (country.name, getattr(country, "official_name", country.name),
                 getattr(country, "common_name", country.name))
} | {"united states", "united kingdom", "south korea", "north korea", "england", "scotland",
     "wales", "northern ireland", "vietnam", "taiwan", "russia", "uae", "u.a.e.", "usa",
     "u.s.a.", "u.s.", "uk", "u.k.", "us only"})
COUNTRY_CODE = re.compile(r"(?<![\w.])(?:US|UK|UAE)(?![\w.])|(?i:\bremote[–—: (,\s-]+us\b|^\s*us\s*$)")
INDIA_COUNTRY = re.compile(r"\bindia\b")
SENIOR_TITLE = re.compile(r"\b(senior|staff|principal|manager|director|lead|sr)\b", re.I)
EARLY_CAREER = re.compile(r"\b(fresher|entry|graduate|junior|intern(?:ship)?|new grad)\b", re.I)
MANDATORY = re.compile(r"\b(required|must have|mandatory|essential)\b", re.I)
PREFERRED = re.compile(r"\b(preferred|preferably|desirable|nice to have|nice-to-have|bonus|a plus|advantage|ideal(?:ly)?)\b", re.I)
REQUIRED = re.compile(r"\b(required|requirements?|minimum|at least|must have|mandatory|essential)\b", re.I)
NUMBER = r"\d{1,2}(?:\.\d+)?"
COHORT_YEARS = r"20\d{2}(?:\s*(?:,\s*(?:and |or )?|/|to|through|and|or|[-–—])\s*20\d{2})*"
GRADUATION = re.compile(
    rf"\b(?:class(?:es)? of|batch(?:es)?(?: of)?|graduat(?:ing|ion(?: year)?|e|ed)(?:\s+(?:in|between))?)"
    rf"\s*:?\s*({COHORT_YEARS})\b|\b({COHORT_YEARS})\s+(?:graduat(?:ing )?batch|batch|graduates? only)\b",
    re.I,
)
COHORT_RANGE = re.compile(r"(20\d{2})\s*(?:[-–—]|to|through)\s*(20\d{2})", re.I)
DURATION = re.compile(
    rf"(?<![\w.])(?P<lower>{NUMBER})\s*\+?\s*"
    rf"(?:(?:-|–|—|to)\s*(?P<upper>{NUMBER})\s*)?"
    r"(?P<unit>years?|yrs?|months?)\b", re.I,
)
EXPERIENCE = re.compile(r"\b(experience|exp|background|working (?:with|as|in)|hands[ -]on|professional practice|building|developing|designing|managing|leading)\b", re.I)
NO_EXPERIENCE = re.compile(
    r"\b(?:no (?:(?:prior|previous|professional|relevant|work|industry)\s+){0,3}experience(?:\s+is)?[ -]+(?:required|needed|necessary)"
    r"|(?:(?:prior|previous|professional|work|industry) ){1,3}experience (?:is )?not (?:required|needed|necessary)"
    r"|(?:freshers?|fresh graduates?) (?:only|(?:can|may) (?:also )?apply|(?:are )?(?:also )?(?:welcome|encouraged|eligible))"
    r"|(?:hiring|open to|looking for|recruiting) (?:for )?(?:freshers?|fresh graduates?)"
    r"|freshers? hiring|zero (?:years? of )?(?:prior |work )?experience required)\b"
    r"|^\s*experience (?:is )?not (?:required|needed|necessary)\b", re.I | re.M,
)
FRESHER_EXCLUSION = re.compile(
    r"\b(?:no freshers?|(?:not (?:open to|for|hiring)|excluding) freshers?"
    r"|freshers? (?:(?:are |need |should |please )?not (?:eligible|welcome|apply|allowed|considered)|cannot apply))\b",
    re.I,
)
EXPERIENCE_CAP = re.compile(r"\b(?:up to|at most|maximum(?: of)?|no more than)\s*$", re.I)
NEW_GRAD = re.compile(r"\b(?:new|fresh|recent)[ -]grad(?:uate)?s?\b", re.I)
EXPERIENCE_HEADING = re.compile(
    r"(?:requirements?|(?:minimum |basic |required |preferred |desired )?qualifications|"
    r"(?:minimum |required |preferred |desired )?experience(?: required| preferred)?|"
    r"preferred skills|nice to have|what you(?:'ll| will) (?:need|bring)|what we(?:'re| are) looking for|"
    r"eligibility|must haves?)", re.I,
)
RESTRICTED_LOCATION = re.compile(
    r"\b(?:us|usa|united states|uk|united kingdom|canada|india|europe|emea|apac|australia|"
    r"north america|latin america|latam|germany|france|singapore|based in|within)\b", re.I,
)


def duration_label(months):
    if months == 0:
        return "0 years"
    if months % 12:
        return f"{months} month" + ("" if months == 1 else "s")
    years = months // 12
    return f"{years} year" + ("" if years == 1 else "s")


def minimum_months(duration):
    multiplier = 1 if duration["unit"].lower().startswith("month") else 12
    return round(float(duration["lower"]) * multiplier)


@lru_cache(maxsize=1024)
def experience_requirements(description, title=""):
    required, preferred = [], []
    section = ""
    graduate_title = NEW_GRAD.search(title)
    # A title like "Python Developer (0–2 yrs)" can carry the only stated minimum.
    for item in DURATION.finditer(title):
        title_years = item["unit"].lower().startswith(("year", "yr"))
        if (title_years and (item["upper"] or minimum_months(item) == 0)) or EXPERIENCE.search(title):
            (preferred if PREFERRED.search(title) else required).append((minimum_months(item), title))
    for raw in re.split(r"\n|[;•●]|(?<!\d)\.(?=\s+[A-Z]|$)", description):
        clause = " ".join(raw.split()).strip(" -")
        if not clause:
            continue
        heading = clause.split(":", 1)[0].strip()
        if EXPERIENCE_HEADING.fullmatch(heading):
            if PREFERRED.search(heading):
                section = "preferred"
            else:
                section = "required"
        elif re.fullmatch(r"about .*|responsibilities|benefits|perks|what you(?:'ll| will) do", heading, re.I):
            section = ""
        durations = list(DURATION.finditer(clause))
        for index, item in enumerate(durations):
            end = durations[index + 1].start() if index + 1 < len(durations) else len(clause)
            start = durations[index - 1].end() if index else 0
            heading_end = clause.find(":", start, item.start())
            fragment = clause[heading_end + 1 if heading_end >= 0 else start:end]
            nearby = clause[max(start, item.start() - 45):min(end, item.end() + 65)]
            if not (EXPERIENCE.search(nearby) or (section and re.search(r"\b(?:with|using|in)\b", clause[item.end():end]))):
                continue
            if re.search(r"\b(?:we have|our company|company has|in business|were founded)\b", nearby, re.I):
                continue
            if EXPERIENCE_CAP.search(clause[start:item.start()]):
                if graduate_title or NEW_GRAD.search(clause):
                    required.append((0, clause[:220]))
                continue
            months = minimum_months(item)
            # A qualifying preference applies to the duration nearest that wording.
            mandatory = bool(MANDATORY.search(fragment))
            optional = bool(re.search(r"\bnot (?:strictly )?required\b", fragment, re.I))
            optional = optional or ((bool(PREFERRED.search(fragment)) or section == "preferred") and not mandatory)
            (preferred if optional else required).append((months, clause[:220]))

    explicit_none = (NO_EXPERIENCE.search(description) or NO_EXPERIENCE.search(title)
                     or re.search(r"\bfreshers?\b", title, re.I))
    if explicit_none and not required:
        required.append((0, explicit_none.group(0)))
    minimum, evidence = max(required, default=(None, ""), key=lambda item: item[0])
    preferred_months = max((months for months, _ in preferred), default=None)
    return minimum, evidence, preferred_months


@lru_cache(maxsize=1024)
def fresher_exclusion(title, description):
    match = FRESHER_EXCLUSION.search(title) or FRESHER_EXCLUSION.search(description)
    return match.group(0) if match else ""


def experience(job, config):
    minimum, evidence, preferred_months = experience_requirements(job["description"], job["title"])
    candidate = config.get("experience_months", -1)
    entry = bool(EARLY_CAREER.search(config["experience"]))
    if candidate == -1:
        candidate = 0 if entry else None
    senior = bool(SENIOR_TITLE.search(job["title"]))
    exclusion = fresher_exclusion(job["title"], job["description"])
    if exclusion and minimum == 0:
        minimum, evidence = None, exclusion
    if exclusion and (entry or candidate == 0):
        status, reason = "review", "The posting excludes freshers."
        evidence = exclusion
    elif minimum is not None and minimum > 0 and (candidate is None or candidate < minimum):
        status = "review"
        reason = "Add your relevant experience in Settings to compare." if candidate is None else (
            f"Posting asks for at least {duration_label(minimum)}. Your profile has {duration_label(candidate)}."
        )
    elif senior and (entry or candidate == 0):
        status, reason = "review", "This posting has a senior title."
    elif minimum is not None:
        status, reason = "match", ("No experience required." if minimum == 0 else f"At least {duration_label(minimum)} required.")
    else:
        status, reason = "unspecified", "No minimum experience stated."
    if preferred_months is not None:
        reason = f"{reason} {duration_label(preferred_months).capitalize()} preferred."
    return {"status": status, "summary": reason, "evidence": evidence, "minimum_months": minimum,
            "preferred_months": preferred_months, "senior_title": senior,
            "accepts_freshers": minimum == 0 and not senior and not exclusion}


@lru_cache(maxsize=1024)
def graduation_years(description):
    stated = set()
    for prefix, suffix in GRADUATION.findall(description):
        group = prefix or suffix
        years = [int(value) for value in re.findall(r"20\d{2}", group)]
        stated.update(years)
        for start, end in COHORT_RANGE.findall(group):
            lower, upper = sorted((int(start), int(end)))
            stated.update(range(lower, upper + 1))
    return tuple(sorted(stated))


def graduation_matches(description, year):
    stated = graduation_years(description)
    return not stated or year in stated


def normalize_place(value):
    value = " ".join(value.casefold().split())
    for alias, city in CITY_ALIASES.items():
        value = re.sub(r"(?<!\w)" + re.escape(alias) + r"(?!\w)", city, value)
    return value


def opportunity_region(job):
    location = job["location"]
    # A title such as "Data Analyst (Remote — India)" can qualify a bare remote label.
    if re.fullmatch(r"(?:remote|hybrid|anywhere|unspecified)?", location.strip(), re.I):
        location = f"{location}; {job['title']}" if re.search(r"\bremote\b", job["title"], re.I) else location

    india = overseas = False
    for item in re.split(r"[;|/\n]", location):
        place = normalize_place(item)
        indian_country = bool(INDIA_COUNTRY.search(place)) or item.strip() == "IN"
        foreign_country = bool(FOREIGN_COUNTRY.search(place) or COUNTRY_CODE.search(item))
        india |= indian_country or (not foreign_country and bool(INDIA_CITY_OR_STATE.search(place)))
        overseas |= foreign_country or (not indian_country and bool(FOREIGN_CITY.search(place)))
    if india:
        return "mixed" if overseas else "india"
    return "overseas" if overseas else "unknown"


PLACEMENT_TITLE = re.compile(r"\b(?:trainee|apprentic(?:e|es|eship))\b", re.I)
TRAINING = re.compile(
    r"\b(?:(?:structured|formal|paid|hands[- ]on|on[- ]the[- ]job) training|training (?:is |will be )?provided|"
    r"(?:receive|undergo|complete) (?:a |our )?training|mentorship (?:program|provided)|"
    r"(?:you will|you'll) (?:be trained|receive mentorship)|mentor[- ]led (?:sessions|training)|"
    r"train(?:ed|ing)? (?:you )?from scratch)\b", re.I,
)
BEGINNER_TRAINING = re.compile(
    r"\b(?:train(?:ed|ing)? (?:you )?from scratch|no (?:prior |previous )?(?:work |professional )?experience (?:is )?required|"
    r"prior (?:ai or programming|programming|technical) (?:knowledge|experience) is helpful but not required)\b", re.I,
)
EMPLOYEE = re.compile(
    r"\b(?:employee from day (?:one|1)|(?:hired|employed) (?:as (?:a |an )?)?(?:full[- ]time|permanent|regular) "
    r"employee(?:s)? (?:from|on) (?:day (?:one|1)|joining)|(?:a |this is a )permanent (?:position|role))\b", re.I,
)
CONVERSION = re.compile(
    r"\b(?:pre[- ]placement offer|ppo|job offer (?:post|after) (?:the )?internship|"
    r"(?:full[- ]time|permanent) (?:job |employment )?(?:offer|conversion)\b|"
    r"(?:convert(?:ed)?|conversion|transition|absorption)\s+(?:into|to|as)\s+(?:a |an )?(?:full[- ]time|permanent)|"
    r"(?:full[- ]time (?:employment|role|position)|permanent employment) (?:upon|after) (?:successful )?completion)\b", re.I,
)
NEGATIVE_PATH = re.compile(
    r"\b(?:no|without) (?:\w+ ){0,4}(?:ppo|offer|conversion|hiring|employment)\b|"
    r"\b(?:do not|does not|will not|cannot|won't) (?:provide|include|offer|lead to|convert)\b|"
    r"\b(?:not eligible for|not offered|not available)\b", re.I,
)


@lru_cache(maxsize=1024)
def training_path(title, kind, description):
    placement = "apprenticeship" if re.search(r"\bapprentic(?:e|es|eship)\b", title, re.I) else (
        "trainee" if PLACEMENT_TITLE.search(title) else "internship" if kind == "internship" else ""
    )
    training = beginner = employee = conversion = ""
    for sentence in re.split(r"\n+|(?<=[.!?;])\s+", description):
        sentence = sentence.strip()
        if not sentence:
            continue
        if TRAINING.search(sentence) and not re.search(r"\b(?:no|without) (?:\w+ ){0,3}training\b", sentence, re.I):
            training = training or sentence
        if BEGINNER_TRAINING.search(sentence):
            beginner = beginner or sentence
        if not NEGATIVE_PATH.search(sentence):
            if EMPLOYEE.search(sentence) and not re.search(r"\b(?:after|upon|following)\b", sentence, re.I):
                employee = employee or sentence
            if CONVERSION.search(sentence):
                conversion = conversion or sentence
    if placement in {"apprenticeship", "internship"}:
        employee = ""
    if employee:
        path = "employee"
    elif conversion:
        path = "conditional"
    else:
        path = "unstated"
    return {
        "placement": placement, "path": path, "training": bool(training),
        "training_quote": training[:350], "employment_quote": (employee or conversion)[:350],
        "beginner_quote": beginner[:350] if training else "",
    }


def work_mode(job):
    mode = {"on-site": "onsite", "on_site": "onsite"}.get(job.get("work_mode"), job.get("work_mode"))
    if mode in WORK_MODES and mode != "unknown":
        return mode
    for expression, mode in [(r"\bhybrid\b", "hybrid"), (r"\b(?:on[ -]?site|in[ -]office)\b", "onsite"), (r"\bremote\b", "remote")]:
        if re.search(expression, job["location"] + " " + job["title"], re.I):
            return mode
    description = job["description"]
    if re.search(r"\b(?:fully remote|100% remote|remote[- ]first|work from home)\b", description, re.I):
        return "remote"
    return "unknown"


def location(job, config):
    place = normalize_place(job["location"])
    mode = work_mode(job)
    locations = [normalize_place(value) for value in config["locations"]]
    matches = [value for value in locations if value != "remote" and
               re.search(r"(?<!\w)" + re.escape(value) + r"(?!\w)", place)]
    remote_region = mode == "remote" and RESTRICTED_LOCATION.search(job["location"] + " " + job["title"])
    if not locations:
        status, summary = "unspecified", "No preferred locations set."
    elif matches:
        status, summary = "match", "Matches a preferred location."
    elif "remote" in locations and mode == "remote" and not remote_region:
        status, summary = "match", "Matches your remote preference."
    elif remote_region and "remote" in locations:
        status, summary = "review", "Remote listing names a region. Check whether you can work from your location."
    elif not place and mode == "unknown":
        status, summary = "review", "The employer has not specified a location."
    else:
        status, summary = "review", "Outside your preferred locations."
    return {"status": status, "summary": summary, "mode": mode, "mode_label": WORK_MODES[mode]}
