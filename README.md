# CareerPilot AI

CareerPilot is a local React, FastAPI and SQLite workspace for discovering jobs, preparing applications and tracking recruiter replies. The workspace starts empty in semi-autonomous mode with the agent paused. Set any location, experience, or role preferences for each candidate in Settings.

## Run on Windows

1. Install [Python 3.11+](https://www.python.org/downloads/windows/) and [Node.js 22+ with npm](https://nodejs.org/en/download). Enable **Add python.exe to PATH** if the Python installer offers it.
2. Extract the source ZIP and run `start.bat`. The first run installs the dependencies and builds the dashboard.
3. Keep the launcher window open. Once it reports that Uvicorn is running, open http://127.0.0.1:8765 if the browser does not open automatically.

If Windows reports that `py` is not recognized, download the latest launcher. It can use either `py.exe` or `python.exe`. In a new Command Prompt, run `python --version` and `node --version` to check that the required runtimes are installed.

If `py` reports **No runtime installed**, Python Install Manager is present and needs a runtime. Run these commands in a new Command Prompt before starting CareerPilot again:

```bat
py install 3.12
py -3.12 --version
```


On macOS or Linux, run `./start.sh` from the project folder, then open http://127.0.0.1:8765. You can also launch the app manually:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm --prefix frontend ci
npm --prefix frontend run build
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8765
```

Use a single backend process. Its scheduler runs while your computer and the app are on. The SQLite database is created automatically in `data/`, which also holds the Gmail token by default. Keep the server on loopback for personal use. There is no application-level multi-user login.

## First application

1. Open **Resume Studio**, upload a PDF, DOCX or TXT, then verify the extracted text. Scanned PDFs are recognized locally. Review the recognized text for errors, or use **Paste resume text** to enter it manually. Password-protected PDFs must be unlocked before upload.
2. Open **Opportunity Finder → Find jobs from resume**. CareerPilot reads the verified resume by section, distinguishes project and work evidence from skills that are listed or studied, and searches the included public Greenhouse, Lever, Ashby and SmartRecruiters boards. Recommended requires role alignment, evidence and fit. CareerPilot recognizes equivalent job titles and keeps related role families only when at least two project or work skills also appear in the posting; opening a role shows the reason for that match. A fresher’s recommended list requires an early-career signal. Open **Needs review** to see other saved roles and missing requirements. The new-posting filter uses employer publication dates when available. Update dates, aggregator listing dates, and unknown dates are labeled separately. Matched resume keywords appear beside each result. Add target roles for occupations the built-in role list does not recognize.
3. In **Settings**, add employer board slugs relevant to the candidate. For a board URL ending in `mycompany`, enter `mycompany`. To broaden search beyond company boards, configure `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` and `ADZUNA_COUNTRY` in `.env`. Use `ADZUNA_COUNTRIES=in,gb,us,ca,au,sg` to query multiple markets when you have Adzuna credentials. Adzuna receives role and location search terms. The resume itself is processed by CareerPilot.
4. Open the job and check the matching result. Opportunity Finder shows the experience and location checks, including a stated required minimum and any preferred experience. Set relevant experience in months in **Settings** to compare with postings. Opportunity Finder shows India by default. Check **Include overseas** to view roles located outside India. Listings offering both Indian and overseas locations appear in the India view. Remote or unspecified locations require a country or recognizable city to appear in either view. Use city, work arrangement, and **Experience years** to refine the list. For example, entering `1.5` keeps listings whose stated minimum is 18 months or less. Leave the field empty to include listings with no stated minimum. Roles that need review stay visible. Every imported company starts with a portal-only policy.
5. For legitimate email applications, open **Company Directory** and add the recruiting address and its public or authorized source URL. Verify the address yourself and choose **Email allowed** only when the company permits email applications. CareerPilot records your verification. It does not infer addresses, confirm mailbox ownership or submit ATS forms.
6. Use **Request specialized resume** to start the company research and review. Use **Prepare outreach** separately if you want an email draft for an eligible posting.
7. In **Email Centre**, review the draft, optionally edit the subject and message, then approve it. You can choose a send time or leave it blank to queue for the next permitted window. The agent must be running and Gmail connected for delivery.
8. Use **Application Tracker** to move cards, record manual applications, schedule interviews and export XLSX. **Interview Centre** lists invitations and saved dates. Check original replies in **Email Centre** if the classification needs correction.

## Fresher training and hiring

In **Opportunity Finder**, select **Freshers** to show listings that welcome freshers or accept zero years of experience, including ranges like 0–2 years. The Freshers column shows the result alongside each job. Check the job details for the original wording and any other eligibility requirements. Senior titles, explicit exclusions and mandatory experience above zero take precedence over fresher wording.

In **Opportunity Finder → Location and experience**, check **Only unstated experience** to browse saved postings without a required minimum, including postings that mention preferred experience. This filter starts in **All saved**. Enter `0` in **Experience years** to find postings that explicitly accept zero experience.

In **Opportunity Finder**, use **Training and hiring path** to see employee roles with documented training, beginner training, trainee and apprenticeship programs, internships, or postings that mention possible full-time conversion. Open a posting to see the matching wording. A trainee title or training language alone does not establish employee status. CareerPilot expands early-career searches on SmartRecruiters and checks general engineering trainee programs for at least two skills backed by resume projects or work.

Open **Search LinkedIn and other job portals** to run a direct search on LinkedIn, Naukri, Indeed India, Internshala, AICTE, or NATS. Use **Add opportunity** to save a listing and its description for fit analysis. These links open the external sites and do not automatically import results.

## Specialized resumes

Open a job in Opportunity Finder and choose **Request specialized resume**. Discovery saves listings without generating resumes. A specialized request researches the posting and available employer guidance, prepares a single-column draft from verified facts, and checks four areas before export: source facts, role evidence, format and layout, and readable text in PDF and DOCX. An interview preparation brief and the research links stay with the version in Resume Studio.

CareerPilot can look up publicly indexed first-person posts through Hacker News search. Set `BRAVE_SEARCH_API_KEY` in `.env` to broaden the search to employer guidance and public candidate accounts across the web. The query uses the company and role names. You can also supply a public example link and your own notes. Candidate accounts provide preparation ideas. File formats are reported only when the posting explicitly names them, and the employer's upload form can specify further limits.

## Multiple candidates and computers

Use **Switch candidate** at the bottom of the sidebar to create, rename or change profiles. A new profile starts with its own blank resume and preferences. Resumes, jobs, outreach, contacts and Gmail authorization are stored separately for each profile. Switching pauses the profile you leave, and scheduled work runs only for the active profile.

Each computer has its own local workspace. To move an existing workspace, stop CareerPilot on both systems and copy the project’s `data/` directory (or your configured `CAREERPILOT_DATA` directory) to the new installation. A copied Gmail token grants access to its account. Copy it only between devices authorized to use that account, or reconnect Gmail on the new device. The browser job finder in docs/ is separate from the local application and its private workspace.

## Connect Gmail

Enable the Gmail API in your Google Cloud project and create an OAuth client of type **Desktop app**. If the consent screen is in Testing, add the Gmail address as a test user. Save the Google-provided client as `gmail-client.json` next to this README. Run one of these from the project root, then complete authorization in your browser:

```powershell
.venv\Scripts\python.exe -m backend.gmail
```

```sh
.venv/bin/python -m backend.gmail
```

The command uses the active candidate unless you pass `--profile PROFILE_ID` from Settings. Use the Gmail account that belongs to that person. If you enter an email address in the profile settings, CareerPilot checks that it matches the authorized Gmail account before sending.

The Gmail integration uses send and read-only scopes to deliver the message with the attached resume and to read tracked threads. You can revoke access in your Google account. Delete the local token to disconnect the app. Keep client configuration and token files private.

## Agent behavior

- **Manual** discovers opportunities and lets you track submissions yourself.
- **Semi-autonomous** prepares applications and creates drafts. Sending requires approval.
- **Autonomous** queues eligible email applications for verified, email-permitted companies. The sending window, daily and weekly limits, and company cooldown are checked at delivery time.
- **Pause** suspends scheduled work. **Emergency stop** returns queued emails to drafts and prevents new sends. A Gmail request already in progress may still finish.
- Delivery with an uncertain Gmail outcome is reconciled against Sent by message ID before CareerPilot marks it sent. The agent does not repeat an ambiguous delivery.
- Reply classification uses rules and can be corrected on the application card. The agent does not send follow-ups, respond to interview invitations or accept offers.
- Live Agent records stage, timestamp and details. Analytics and charts are based on the applications and replies recorded in your workspace.

## Optional Gemini

Copy `.env.example` to `.env` and specify `GEMINI_API_KEY` to use Gemini for selecting a relevant, verbatim resume bullet for email personalization. This sends the job description and up to eight matching resume bullet candidates to Google. Leaving the API key blank keeps personalization local. If Gemini is unavailable, CareerPilot uses local keyword matching. Resume claim validation never depends on the model.

## Development and tests

```sh
.venv/bin/python -m unittest discover -s tests -v
npm --prefix frontend run build
```

For frontend development, run FastAPI on port 8765 and use `npm --prefix frontend run dev`. The Vite server forwards API requests to FastAPI. The production frontend is served directly by FastAPI after a build.


## Standalone CareerPilot website

Publish only `docs/`. Under GitHub Settings → Pages, select Deploy from a branch → main → /docs and save. GitHub Free requires a public repository for Pages. Changes pushed to that folder republish automatically once enabled. The separate Pages workflow is an alternative for Actions deployments. Keep secrets and local user files outside the published directory.

Guest mode keeps résumés, drafts, answers and application status in this tab. Export the tracker before closing. For accounts, Google login, private cloud storage and owner statistics follow [Supabase setup](supabase/README.md). Administrators can see membership and usage totals. Passwords are handled by the authentication provider.

Open an application to review suggested text and reuse answers. Drafts use browser AI where supported and templates otherwise. The [optional Chrome extension](extension/README.md) helps fill supported fields. Check all details and submit on the employer site yourself. The live visualization shows browser events for the rules-based matcher. The Python dashboard above remains a separate local application.

Visitors can select PDF, DOCX or TXT files, or paste text. Extraction and keyword matching run in the browser. The site contacts public employer boards for listings. The optional external search links use a role and location. Scanned PDFs need a text version. Match labels are estimates and employer requirements take precedence.

Run `node --test tests/public-finder.test.mjs` to check the matcher. With the Python dependencies installed, `python -m tools.job_catalog` rebuilds the dated job index and matching rules. Recheck the hand-picked roles in `docs/spotlight.json` before refreshing the catalogue. These are shown for ten days after a build. The main snapshot expires after 21 days. The browser checks a selection of live employer feeds after one day. **Refresh jobs** requests all listed boards. Network availability and employer permissions affect coverage.

To run locally without the dashboard, serve the directory with `python -m http.server 8088 --directory docs --bind 127.0.0.1` and open http://127.0.0.1:8088/.

Run all browser logic tests with `node --test tests/*.test.mjs`. Rebuild the extension download with `python tools/package_extension.py`.

Fonts are Manrope and Instrument Serif. Icons use Lucide. Background photography comes from Unsplash ([1](https://images.unsplash.com/photo-1469474968028-56623f02e42e), [2](https://images.unsplash.com/photo-1500534314209-a25ddb2bd429), [3](https://images.unsplash.com/photo-1518837695005-2083093ee35b), [4](https://images.unsplash.com/photo-1519681393784-d120267933ba)). Browser dependency licenses including PDF.js, fflate and Supabase Auth are in `docs/vendor/`.

### Pro invitations

The hosted app gives the verified owner and accounts with private theme assignments the Pro interface. A display name alone can preview a theme but does not activate Pro. Use the existing private theme table from the Supabase setup. Never commit member addresses to the website. All listings are public and the Pro interface is a courtesy feature, not a paywall or an authorization boundary. Member data still requires database permissions.

Open Find jobs to view combined matches, or use the themed button to isolate additional employers. The country picker appears after enabling Include overseas. It uses explicit location data, so ambiguous cities can be absent from country-specific results. Select two or three postings to compare them in the Pro panel. Picks are temporary. Skill report counts listings mentioning each skill and flags résumé overlap locally. It does not infer proficiency or promise eligibility.

Run `python -m tools.pro_catalog` to update the additional index. The daily Pages workflow runs this independently after the regular refresh. If additional feeds fail, the app keeps the last successful index for up to 21 days. No résumé data goes to these feeds.
