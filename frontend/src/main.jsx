import { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  CircleHelp,
  ClipboardList,
  Command,
  FileText,
  LayoutGrid,
  Mail,
  MapPin,
  Menu,
  Orbit,
  Pause,
  Play,
  Plus,
  Radio,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Square,
  Target,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import WorkflowNetwork, { networkStatus } from "./WorkflowNetwork";
import "./style.css";

const sections = [
  ["Overview", LayoutGrid],
  ["Opportunity Finder", Search],
  ["Live Agent", Radio],
  ["Application Tracker", ClipboardList],
  ["Resume Studio", FileText],
  ["Email Centre", Mail],
  ["Interview Centre", CalendarDays],
  ["Company Directory", Building2],
  ["Analytics", ChartNoAxesCombined],
  ["Settings", Settings2],
];
const descriptions = {
  "Opportunity Finder":
    "Find eligible internships and entry-level roles from your configured job boards.",
  "Live Agent":
    "Inspect discovery, resume validation, outreach and reply monitoring.",
  "Application Tracker":
    "Move applications through your pipeline and inspect their history.",
  "Resume Studio": "Verify your master resume and compare tailored versions.",
  "Email Centre":
    "Review drafts, manage scheduled outreach and read recruiter replies.",
  "Interview Centre":
    "Keep interview dates and preparation notes in one place.",
  "Company Directory":
    "Record recruiting contacts, verification sources and company application policies.",
  Analytics: "See how your applications move through the hiring process.",
  Settings:
    "Configure your preferences, discovery sources and outreach schedule.",
};
const groups = [
  ["Discovered", ["Discovered"]],
  ["Resume prepared", ["Resume Prepared", "Ready to Apply"]],
  [
    "Application sent",
    ["Application Sent", "Awaiting response", "Application acknowledged"],
  ],
  [
    "Recruiter responded",
    ["Positive response", "Action required", "Manual review"],
  ],
  ["Assessment", ["Assessment pending"]],
  ["Interview", ["Interview invited"]],
  ["Outcome", ["Offer received", "Rejected"]],
];
const emptyJob = {
  company: "",
  title: "",
  url: "",
  location: "",
  kind: "internship",
  work_mode: "unknown",
  description: "",
};
const emptyCompany = {
  name: "",
  website: "",
  recruiter: "",
  email: "",
  evidence: "",
  policy: "portal",
  verified: false,
};
const modeNames = {
  manual: "Manual",
  semi: "Semi-autonomous",
  autonomous: "Autonomous",
};
const sentStatuses = new Set([
  "Application Sent",
  "Awaiting response",
  "Application acknowledged",
]);
const good = new Set([
  "Positive response",
  "Interview invited",
  "Offer received",
  "Assessment pending",
  "Action required",
]);
const fmt = (date) =>
  date
    ? new Date(date).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
const localInput = (date) =>
  date
    ? new Date(
        new Date(date).getTime() - new Date(date).getTimezoneOffset() * 60000,
      )
        .toISOString()
        .slice(0, 16)
    : "";
const valueDate = (value) => (value ? new Date(value).toISOString() : null);

const profileDownload = (path, profileId) =>
  path + "?profile=" + encodeURIComponent(profileId);

async function api(path, method = "GET", value, profileId) {
  const form = value instanceof FormData;
  const response = await fetch("/api" + path, {
    method,
    headers: {
      ...(value === undefined || form
        ? {}
        : { "Content-Type": "application/json" }),
      ...(profileId ? { "X-CareerPilot-Profile": profileId } : {}),
    },
    body:
      value === undefined ? undefined : form ? value : JSON.stringify(value),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : (data.detail?.[0]?.msg ?? "Request failed."),
    );
  }
  return response.json();
}

function Button({ icon: Icon, children, variant = "", ...props }) {
  return (
    <button className={"button " + variant} {...props}>
      {Icon && <Icon size={16} />}
      {children}
    </button>
  );
}
function Badge({ children, tone = "" }) {
  return <span className={"badge " + tone}>{children}</span>;
}
function Field({ label, children, wide = false }) {
  return (
    <label className={wide ? "wide" : ""}>
      <span>{label}</span>
      {children}
    </label>
  );
}
function Input({ name, value, set, ...props }) {
  return (
    <input
      value={value[name] ?? ""}
      onChange={(event) => set({ ...value, [name]: event.target.value })}
      {...props}
    />
  );
}
function Select({ name, value, set, options }) {
  return (
    <select
      value={value[name]}
      onChange={(event) => set({ ...value, [name]: event.target.value })}
    >
      {options.map((option) => {
        const [key, label] = Array.isArray(option) ? option : [option, option];
        return (
          <option key={key} value={key}>
            {label}
          </option>
        );
      })}
    </select>
  );
}
function Empty({ icon: Icon = BriefcaseBusiness, title, children, action }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon size={24} />
      </div>
      <strong>{title}</strong>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
function Panel({ title, subtitle, action, children, className = "" }) {
  return (
    <section className={"panel " + className}>
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
function Modal({ title, close, children }) {
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (
          event.target === dialog.current &&
          !event.target.closest(".modal-content")
        )
          close();
      }}
    >
      <div className="modal-content">
        <div className="panel-head">
          <h2>{title}</h2>
          <button
            className="icon-button"
            aria-label="Close dialog"
            onClick={close}
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

function App() {
  const [data, setData] = useState(null);
  const [page, setPage] = useState("Overview");
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(0);
  const [mobile, setMobile] = useState(false);
  const [modal, setModal] = useState(null);
  const [range, setRange] = useState(7);
  const [connected, setConnected] = useState(false);
  const [profileChooser, setProfileChooser] = useState(false);
  const profileRef = useRef(null);
  const refreshSequence = useRef(0);
  const nav = (key) => {
    setPage(key);
    setMobile(false);
    setModal(null);
    window.scrollTo(0, 0);
  };
  const refresh = useCallback(async () => {
    const sequence = ++refreshSequence.current;
    const state = await api("/state");
    if (sequence !== refreshSequence.current) return;
    if (profileRef.current !== state.profile_id) setModal(null);
    profileRef.current = state.profile_id;
    setData(state);
  }, []);

  useEffect(() => {
    refresh().catch((error) => setNotice({ error: true, text: error.message }));
    const stream = new EventSource("/api/events");
    stream.onopen = () => setConnected(true);
    stream.onerror = () => setConnected(false);
    stream.addEventListener("refresh", () => refresh().catch(() => {}));
    return () => stream.close();
  }, [refresh]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5500);
    return () => clearTimeout(timer);
  }, [notice]);

  async function run(path, method, value, message, callback, onError) {
    setBusy((count) => count + 1);
    try {
      const result = await api(path, method, value, data?.profile_id);
      await refresh();
      if (message) setNotice({ text: message });
      callback?.(result);
      return result;
    } catch (error) {
      if (onError) onError(error.message);
      else setNotice({ error: true, text: error.message });
    } finally {
      setBusy((count) => count - 1);
    }
  }
  const action = (command) =>
    run(
      "/agent/" + command,
      "POST",
      undefined,
      {
        discover: "Discovery requested.",
        start: "Agent started.",
        pause: "Agent paused.",
        stop: "Emergency stop activated. Queued emails moved to drafts.",
        replies: "Reply check requested.",
      }[command],
    );
  const activePerson = data?.people.find(
    (person) => person.id === data.profile_id,
  );
  const common = { data, run, busy, modal, setModal, action, nav };
  const renderPage = () => {
    switch (page) {
      case "Opportunity Finder":
        return <Finder {...common} />;
      case "Application Tracker":
        return <Tracker {...common} />;
      case "Resume Studio":
        return <Resumes {...common} />;
      case "Email Centre":
        return <Emails {...common} />;
      case "Company Directory":
        return <Companies {...common} />;
      case "Interview Centre":
        return <Interviews {...common} />;
      case "Live Agent":
        return <Workflow {...common} />;
      case "Analytics":
        return <Analytics {...common} />;
      case "Settings":
        return <Preferences {...common} />;
      default:
        return <Overview {...common} range={range} setRange={setRange} />;
    }
  };
  return (
    <div className="shell">
      {mobile && (
        <button
          className="mobile-overlay"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <aside className={"sidebar " + (mobile ? "show" : "")}>
        <a
          className="brand"
          href="/"
          onClick={(event) => {
            event.preventDefault();
            nav("Overview");
          }}
        >
          <div className="brand-icon">
            <Orbit size={25} />
          </div>
          <span>
            CareerPilot<small>AI</small>
          </span>
        </a>
        <div className="workspace">
          <div className="workspace-icon">
            <Command size={16} />
          </div>
          <div>
            <strong>Personal workspace</strong>
            <small>Local workspace</small>
          </div>
        </div>
        <nav aria-label="Main navigation">
          {sections.map(([label, Icon], index) => (
            <div key={label}>
              {(index === 0 || index === 3 || index === 8) && (
                <div className="nav-group">
                  {
                    ["WORKSPACE", "APPLICATIONS", "INSIGHTS"][
                      [0, 3, 8].indexOf(index)
                    ]
                  }
                </div>
              )}
              <button
                className={"nav-link " + (page === label ? "active" : "")}
                onClick={() => nav(label)}
                aria-current={page === label ? "page" : undefined}
              >
                <Icon size={17} />
                <span>{label}</span>
              </button>
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="mode-card">
            <ShieldCheck size={18} />
            <div>
              <strong>{modeNames[data?.settings.mode || "semi"]} mode</strong>
              <small>
                {data?.settings.mode === "autonomous"
                  ? "Sends within your limits"
                  : data?.settings.mode === "manual"
                    ? "You manage applications"
                    : "Approval before sending"}
              </small>
            </div>
          </div>
          <button
            className="profile-button"
            aria-label="Switch candidate profile"
            onClick={() => setProfileChooser(true)}
            disabled={!activePerson}
          >
            <span className="avatar">
              {(activePerson?.label || "CP").slice(0, 2).toUpperCase()}
            </span>
            <span>
              <strong>{activePerson?.label || "Candidate profile"}</strong>
              <small>Switch candidate</small>
            </span>
            <ChevronDown size={14} />
          </button>
        </div>
      </aside>

      <div className="app-body">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMobile(true)}
            >
              <Menu size={21} />
            </button>
            <span>Workspace</span>
            <span className="slash">/</span>
            <strong>{page}</strong>
          </div>
          <div className="top-actions">
            <span className={"connection " + (connected ? "online" : "")}>
              <i />
              {connected ? "Local workspace online" : "Connecting"}
            </span>
            {data?.source_available && (
              <a className="button" href="/source">
                <ArrowDownToLine size={15} /> Source code
              </a>
            )}
            <button
              className="icon-button activity-bell"
              aria-label="View agent activity"
              onClick={() => nav("Live Agent")}
            >
              <Bell size={18} />
            </button>
          </div>
        </header>
        <main>
          <AnimatePresence mode="wait">
            <motion.div
              key={(data?.profile_id || "loading") + ":" + page}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              {page !== "Overview" && (
                <div className="page-heading">
                  <h1>{page}</h1>
                  <p>{descriptions[page]}</p>
                </div>
              )}
              {data ? (
                renderPage()
              ) : (
                <Empty icon={Activity} title="Loading workspace">
                  Connecting to the local CareerPilot service.
                </Empty>
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      {profileChooser && data && (
        <ProfileChooser
          data={data}
          run={run}
          busy={busy}
          close={() => setProfileChooser(false)}
          onSwitch={(newProfile) =>
            nav(newProfile ? "Resume Studio" : "Opportunity Finder")
          }
        />
      )}
      {notice && (
        <div
          role={notice.error ? "alert" : "status"}
          className={"toast " + (notice.error ? "error" : "")}
        >
          {notice.error ? <CircleHelp size={18} /> : <Check size={18} />}
          {notice.text}
          <button aria-label="Dismiss" onClick={() => setNotice(null)}>
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

function ProfileChooser({ data, run, busy, close, onSwitch }) {
  const active = data.people.find((person) => person.id === data.profile_id);
  const [editor, setEditor] = useState("");
  const [label, setLabel] = useState("");
  async function select(id, isNew = false) {
    const result = await run(
      "/people/" + id + "/select",
      "POST",
      undefined,
      "Candidate profile switched.",
    );
    if (result) {
      close();
      onSwitch(isNew);
    }
  }
  async function save(event) {
    event.preventDefault();
    if (editor === "rename") {
      const result = await run(
        "/people/" + active.id,
        "PATCH",
        { label },
        "Profile name updated.",
      );
      if (result) setEditor("");
    } else {
      const result = await run(
        "/people",
        "POST",
        { label },
        "Candidate profile created.",
      );
      if (result) {
        setEditor("");
        await select(result.id, true);
      }
    }
  }
  return (
    <Modal title="Candidate profiles" close={close}>
      <div className="items">
        {data.people.map((person) => (
          <button
            className="item clickable"
            key={person.id}
            disabled={!!busy || person.id === active.id}
            onClick={() => select(person.id)}
          >
            <strong>{person.label}</strong>
            {person.id === active.id ? (
              <Badge tone="mint">Active profile</Badge>
            ) : (
              <ArrowRight size={16} />
            )}
          </button>
        ))}
      </div>
      <div className="toolbar">
        <Button
          icon={Plus}
          variant="primary"
          type="button"
          disabled={!!busy}
          onClick={() => {
            setEditor("add");
            setLabel("");
          }}
        >
          Add profile
        </Button>
        <Button
          type="button"
          disabled={!!busy}
          onClick={() => {
            setEditor("rename");
            setLabel(active.label);
          }}
        >
          Rename active profile
        </Button>
      </div>
      {editor && (
        <form className="form" onSubmit={save}>
          <Field label="Profile name">
            <input
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              maxLength={80}
              required
              autoFocus
            />
          </Field>
          <Button type="submit" disabled={!!busy}>
            {editor === "add" ? "Create and switch" : "Save name"}
          </Button>
        </form>
      )}
    </Modal>
  );
}

function getMetrics(data) {
  const { jobs, emails } = data;
  return [
    ["Opportunities discovered", jobs.length, BriefcaseBusiness, "violet"],
    [
      "Applications sent",
      jobs.filter((job) => job.applied_at).length,
      Send,
      "blue",
    ],
    [
      "Awaiting response",
      jobs.filter((job) => sentStatuses.has(job.status)).length,
      Mail,
      MapPin,
      "cyan",
    ],
    [
      "Positive responses",
      jobs.filter((job) => good.has(job.status)).length,
      Target,
      "mint",
    ],
    [
      "Interview invitations",
      jobs.filter(
        (job) => job.status === "Interview invited" || job.interview_at,
      ).length,
      CalendarDays,
      "violet",
    ],
    [
      "Rejected",
      jobs.filter((job) => job.status === "Rejected").length,
      X,
      "rose",
    ],
    [
      "Offers received",
      jobs.filter((job) => job.status === "Offer received").length,
      Sparkles,
      "amber",
    ],
    [
      "Scheduled emails",
      emails.filter((email) => email.state === "queued").length,
      Activity,
      "blue",
    ],
  ];
}

function chartData(data, length) {
  const key = (stamp) => new Date(stamp).toDateString();
  return Array.from({ length }, (_, index) => {
    const day = new Date();
    day.setDate(day.getDate() - length + index + 1);
    return {
      name: day.toLocaleDateString(
        undefined,
        length === 7
          ? { weekday: "short" }
          : { month: "short", day: "numeric" },
      ),
      Opportunities: data.jobs.filter((job) => key(job.created_at) === key(day))
        .length,
      Applications: data.jobs.filter(
        (job) => job.applied_at && key(job.applied_at) === key(day),
      ).length,
    };
  });
}

function ActivityChart({ data, range = 7 }) {
  return (
    <div className="chart" aria-label="Daily opportunities and applications">
      <ResponsiveContainer
        width="100%"
        height="100%"
        minWidth={0}
        minHeight={180}
      >
        <AreaChart
          data={chartData(data, range)}
          margin={{ left: -22, right: 12, top: 14, bottom: 0 }}
        >
          <defs>
            <linearGradient id="purple" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#9b85ff" stopOpacity=".26" />
              <stop offset="100%" stopColor="#9b85ff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="4 5"
            stroke="#2b3040"
            vertical={false}
          />
          <XAxis
            dataKey="name"
            stroke="#9299ae"
            tickLine={false}
            axisLine={false}
            tickMargin={12}
            fontSize={12}
          />
          <YAxis
            stroke="#9299ae"
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            domain={[0, (max) => Math.max(4, max)]}
            fontSize={12}
          />
          <Tooltip
            contentStyle={{
              background: "#171b29",
              border: "1px solid #30364a",
              borderRadius: 10,
            }}
          />
          <Area
            type="monotone"
            dataKey="Opportunities"
            stroke="#a08cff"
            strokeWidth={2}
            fill="url(#purple)"
          />
          <Area
            type="monotone"
            dataKey="Applications"
            stroke="#43d6c0"
            strokeWidth={2}
            fill="transparent"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
function Range({ range, setRange }) {
  return (
    <select
      aria-label="Activity chart date range"
      className="range"
      value={range}
      onChange={(event) => setRange(Number(event.target.value))}
    >
      <option value={7}>Last 7 days</option>
      <option value={30}>Last 30 days</option>
    </select>
  );
}
function AgentCard({ data, action, nav, busy }) {
  const state = data.settings.agent;
  return (
    <Panel
      title="Agent control"
      subtitle="Manage your outreach workflow"
      action={<Radio size={20} className="purple-text" />}
      className="agent-card"
    >
      <div className="agent-status">
        <span className={"status-orb " + state}>
          <Orbit size={25} />
        </span>
        <div>
          <strong>
            {state === "running"
              ? "Agent running"
              : state === "paused"
                ? "Agent paused"
                : "Emergency stop active"}
          </strong>
          <small>{modeNames[data.settings.mode]} mode</small>
        </div>
        <Badge tone={state === "running" ? "mint" : "amber"}>
          {state[0].toUpperCase() + state.slice(1)}
        </Badge>
      </div>
      <div className="agent-info">
        <span>Gmail</span>
        <strong>{data.gmail ? "Connected" : "Not connected"}</strong>
      </div>
      <div className="agent-info">
        <span>Daily email limit</span>
        <strong>{data.settings.daily_limit} emails</strong>
      </div>
      <div className="agent-actions">
        <Button
          variant="primary"
          disabled={!!busy}
          icon={state === "running" ? Pause : Play}
          onClick={() => action(state === "running" ? "pause" : "start")}
        >
          {state === "running" ? "Pause agent" : "Start agent"}
        </Button>
        <Button
          variant="danger icon-only"
          icon={Square}
          aria-label="Emergency stop"
          title="Emergency stop"
          disabled={!!busy || state === "stopped"}
          onClick={() => action("stop")}
        />
      </div>
      <button className="text-button" onClick={() => nav("Live Agent")}>
        View live workflow <ArrowRight size={15} />
      </button>
    </Panel>
  );
}

function Overview({ data, range, setRange, action, nav, busy }) {
  return (
    <>
      <section className="hero">
        <div className="hero-content">
          <h1>Application overview</h1>
          <p>
            Track opportunities, prepare your outreach and follow every
            application in one place.
          </p>
          <div className="hero-actions">
            <Button
              variant="primary"
              icon={Search}
              disabled={!!busy || data.settings.agent === "stopped"}
              onClick={() => action("discover")}
            >
              Run discovery
            </Button>
            <Button
              variant="hero-button"
              icon={ArrowRight}
              onClick={() => nav("Application Tracker")}
            >
              View applications
            </Button>
          </div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <span />
          <span />
          <span />
          <i />
          <b />
          <em />
          <div>
            <Orbit size={62} strokeWidth={1.3} />
          </div>
        </div>
      </section>
      <div className="metrics">
        {getMetrics(data).map(([label, value, Icon, tone]) => (
          <article className="metric" key={label}>
            <span className={"metric-icon " + tone}>
              <Icon size={18} />
            </span>
            <div>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          </article>
        ))}
      </div>
      <div className="overview-grid">
        <Panel
          title="Application activity"
          subtitle="Daily outreach and opportunity discovery"
          action={<Range range={range} setRange={setRange} />}
        >
          <div className="chart-legend">
            <span>
              <i />
              Opportunities
            </span>
            <span>
              <i />
              Applications
            </span>
          </div>
          <ActivityChart data={data} range={range} />
        </Panel>
        <AgentCard data={data} action={action} nav={nav} busy={busy} />
      </div>
      <Panel
        className="recent"
        title="Recent opportunities"
        action={
          <button
            className="text-button"
            onClick={() => nav("Opportunity Finder")}
          >
            View all <ArrowRight size={15} />
          </button>
        }
      >
        {data.jobs.length ? (
          <JobTable
            jobs={data.jobs.slice(0, 5)}
            select={() => nav("Opportunity Finder")}
          />
        ) : (
          <Empty
            icon={Search}
            title="Your pipeline is empty"
            action={
              <Button
                icon={ArrowUpRight}
                onClick={() => nav("Opportunity Finder")}
              >
                Open Opportunity Finder
              </Button>
            }
          >
            Add a role manually or configure public job boards in Settings.
          </Empty>
        )}
      </Panel>
    </>
  );
}

const workArrangements = [
  ["unknown", "Unspecified"],
  ["remote", "Remote"],
  ["hybrid", "Hybrid"],
  ["onsite", "On-site"],
];
const discoveryStages = [
  ["Match Master Resume", "Read resume", FileText],
  ["Discover Opportunities", "Search job boards", Search],
  ["Check Job Eligibility", "Check job fit", ShieldCheck],
  ["Save Matching Opportunities", "Save matches", Target],
];
const stageLabels = {
  processing: "In progress",
  analyzing: "Checking",
  complete: "Complete",
  review: "Review",
  failed: "Failed",
  waiting: "Waiting",
};

function DiscoveryFlow({ data, nav }) {
  const [selected, setSelected] = useState("");
  const events = Object.fromEntries(
    data.discovery_flow.map((event) => [event.step, event]),
  );
  const detail = events[selected];
  return (
    <Panel
      title="Live discovery flow"
      subtitle="Follow your current or latest search"
      action={
        nav && (
          <Button type="button" icon={Radio} onClick={() => nav("Live Agent")}>
            Live Agent
          </Button>
        )
      }
    >
      <div className="discovery-flow" aria-label="Live job discovery stages">
        {discoveryStages.map(([step, label, Icon]) => {
          const event = events[step];
          let state = event?.state || "waiting";
          const active =
            data.discovery_running &&
            ["processing", "analyzing"].includes(state);
          if (
            !data.discovery_running &&
            ["processing", "analyzing"].includes(state)
          )
            state = "review";
          return (
            <button
              key={step}
              type="button"
              className={"discovery-node " + state + (active ? " is-live" : "")}
              aria-pressed={selected === step}
              onClick={() => setSelected(step)}
            >
              <span className="discovery-node-icon">
                <Icon size={19} />
              </span>
              <span className="discovery-node-copy">
                <strong>{label}</strong>
                <small>{stageLabels[state]}</small>
              </span>
            </button>
          );
        })}
      </div>
      {selected && (
        <p className="discovery-stage-detail" role="status">
          {detail?.detail || "Waiting for this stage to run."}
        </p>
      )}
    </Panel>
  );
}

function postingDate(job) {
  const timestamp = job.source_date && Date.parse(job.source_date);
  const posted = timestamp && job.date_kind === "posted";
  const age = posted ? Date.now() - timestamp : Infinity;
  const label = {
    posted: "Posted",
    updated: "Source updated",
    listed: "Listed by aggregator",
  }[job.date_kind];
  return {
    recent: age >= 0 && age < 7 * 86400000,
    label: timestamp
      ? (label || "Source date") + " · " + fmt(job.source_date)
      : "Posting date unavailable",
  };
}

function trainingLabel(training) {
  if (training.path === "employee") {
    return training.training ? "Employee role with training" : "Employee role stated";
  }
  if (training.path === "conditional") return "Possible full-time conversion";
  if (training.placement === "apprenticeship") return "Apprenticeship";
  if (training.placement === "trainee") return "Trainee role";
  if (training.training) return "Training or mentorship listed";
  return "";
}

function JobRequirements({ job }) {
  const fit = job.job_fit;
  return (
    <section className="fit-section" aria-label="Job requirements">
      <h3>Job requirements</h3>
      <p>
        {postingDate(job).label} · {fit.career_level}
      </p>
      {trainingLabel(fit.training) && (
        <p><strong>Training and hiring:</strong> {trainingLabel(fit.training)}</p>
      )}
      {[...new Set([fit.training.training_quote, fit.training.beginner_quote, fit.training.employment_quote])].filter(Boolean).map((quote) => (
        <p key={quote}>Posting: “{quote}”</p>
      ))}
      {fit.match_reason && (
        <p>
          <strong>Why this role fits:</strong> {fit.match_reason}
        </p>
      )}
      {fit.required_degree && (
        <p>
          <strong>Education requirement:</strong> {fit.required_degree}
        </p>
      )}
      {fit.graduation_years.length > 0 && (
        <p><strong>Graduation years in posting:</strong> {fit.graduation_years.join(", ")}</p>
      )}
      {fit.required.length > 0 && (
        <p>
          <strong>Required skills:</strong> {fit.required.join(", ")}
        </p>
      )}
      {fit.preferred.length > 0 && (
        <p>
          <strong>Preferred skills:</strong> {fit.preferred.join(", ")}
        </p>
      )}
      {fit.missing.length > 0 && (
        <p>
          <strong>Missing resume evidence:</strong> {fit.missing.join(", ")}
        </p>
      )}
      {fit.limited_evidence.length > 0 && (
        <p>
          <strong>Listed or studied:</strong> {fit.limited_evidence.join(", ")}
        </p>
      )}
      {fit.conditions.length > 0 && (
        <ul>
          {fit.conditions.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {fit.evidence.length > 0 && (
        <details>
          <summary>Resume evidence for this job</summary>
          <ul>
            {fit.evidence.map(({ skill, source, level, quote }) => (
              <li key={skill}>
                <strong>{skill}</strong> · {level} · {source}. “{quote}”
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function OpportunityFit({ job }) {
  return (
    <div className="opportunity-fit">
      <div>
        <strong>Experience</strong>
        <p>{job.experience_fit.summary}</p>
        {job.experience_fit.evidence && (
          <small>Posting: “{job.experience_fit.evidence}”</small>
        )}
      </div>
      <div>
        <strong>Location</strong>
        <p>
          {job.location || "Unspecified"} · {job.location_fit.mode_label}
        </p>
        <small>{job.location_fit.summary}</small>
      </div>
    </div>
  );
}

function JobTable({ jobs, select, showFit = false }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Role</th>
            {showFit && <th>Freshers</th>}
            <th>Location</th>
            {showFit && <th>Experience</th>}
            {showFit && <th>Requirements</th>}
            <th>Match</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((job) => (
            <tr key={job.id}>
              <td>
                <button className="table-link" onClick={() => select(job)}>
                  {job.title}
                </button>
                <small>
                  {job.company} · {job.kind} · {job.source}
                </small>
                {showFit && (
                  <small>
                    {postingDate(job).recent && (
                      <Badge tone="mint">New posting</Badge>
                    )}{" "}
                    {postingDate(job).label}
                  </small>
                )}
                {job.resume_matches?.length > 0 && (
                  <small>
                    Resume matches: {job.resume_matches.slice(0, 4).join(", ")}
                  </small>
                )}
              </td>
              {showFit && (
                <td>
                  {job.experience_fit.accepts_freshers ? (
                    <Badge tone="mint">Yes · 0 years</Badge>
                  ) : job.experience_fit.minimum_months > 0 ? (
                    "Experience required"
                  ) : job.experience_fit.status === "review" || job.experience_fit.senior_title ? (
                    "Review"
                  ) : (
                    "Unstated"
                  )}
                </td>
              )}
              <td>
                {job.location || "Unspecified"}
                {showFit && <small>{job.location_fit.mode_label}</small>}
              </td>
              {showFit && (
                <td className="experience-cell">
                  <span>{job.experience_fit.summary}</span>
                </td>
              )}
              {showFit && (
                <td className="experience-cell">
                  {job.job_fit.required.length > 0 && (
                    <small>
                      Requires {job.job_fit.required.slice(0, 5).join(", ")}
                    </small>
                  )}
                  {job.job_fit.missing.length > 0 && (
                    <small>
                      Evidence gap: {job.job_fit.missing.slice(0, 4).join(", ")}
                    </small>
                  )}
                  <small>
                    {job.job_fit.conditions[0] || job.job_fit.career_level}
                  </small>
                  {trainingLabel(job.job_fit.training) && (
                    <small>{trainingLabel(job.job_fit.training)}</small>
                  )}
                  {job.job_fit.training.beginner_quote && <small>Beginner training stated</small>}
                </td>
              )}
              <td>
                <Badge tone={job.eligibility === "Eligible" ? "mint" : "amber"}>
                  {job.score}%
                </Badge>
                {showFit && (
                  <small>
                    {job.eligibility === "Eligible" ? "Eligible" : "Review fit"}
                  </small>
                )}
              </td>
              <td>{job.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function JobForm({ run, close, busy }) {
  const [job, setJob] = useState(emptyJob);
  return (
    <Modal title="Add opportunity" close={close}>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          run("/jobs", "POST", job, "Opportunity added.", close);
        }}
      >
        <Field label="Job title">
          <Input name="title" value={job} set={setJob} required />
        </Field>
        <Field label="Company">
          <Input name="company" value={job} set={setJob} required />
        </Field>
        <Field label="Location">
          <Input name="location" value={job} set={setJob} />
        </Field>
        <Field label="Work arrangement">
          <Select
            name="work_mode"
            value={job}
            set={setJob}
            options={workArrangements}
          />
        </Field>
        <Field label="Opportunity type">
          <Select
            name="kind"
            value={job}
            set={setJob}
            options={["internship", "full-time", "part-time", "unknown"]}
          />
        </Field>
        <Field label="Application URL" wide>
          <Input name="url" value={job} set={setJob} type="url" required />
        </Field>
        <Field label="Job description" wide>
          <textarea
            value={job.description}
            onChange={(event) =>
              setJob({ ...job, description: event.target.value })
            }
            rows={6}
          />
        </Field>
        <Button variant="primary" icon={Plus} disabled={!!busy}>
          Add opportunity
        </Button>
      </form>
    </Modal>
  );
}

function JobPortalLinks({ includeOverseas, targetRole, opportunityPath }) {
  const focus = opportunityPath === "internship" ? "internship" : "graduate trainee";
  const role = targetRole?.replace(/\b(?:internship|intern|junior|entry level|trainee)\b/gi, "").trim();
  const query = [role, focus].filter(Boolean).join(" ");
  const linkedin = new URL("https://www.linkedin.com/jobs/search/");
  linkedin.searchParams.set("keywords", query);
  if (!includeOverseas) linkedin.searchParams.set("location", "India");
  linkedin.searchParams.set("f_E", "1,2");
  const indeed = new URL("https://in.indeed.com/jobs");
  indeed.searchParams.set("q", query);
  const links = [[includeOverseas ? "LinkedIn · global search" : "LinkedIn", linkedin.href]];
  if (!includeOverseas) {
    links.push(
      ["Naukri", focus === "internship" ? "https://www.naukri.com/internship-jobs" : "https://www.naukri.com/graduate-engineer-trainee-jobs"],
      ["Indeed India", indeed.href],
      ["Internshala", "https://internshala.com/internships/"],
      ["AICTE Internships", "https://internship.aicte-india.org/"],
      ["NATS Apprenticeships", "https://nats.education.gov.in/"],
    );
  }
  return (
    <details className="inset">
      <summary>Search LinkedIn and other job portals</summary>
      <div className="fit-section">
        <p>These searches open on the job portal. Use Add opportunity to save a posting and check it against your resume.</p>
        {includeOverseas && <p>Pick a country on LinkedIn to narrow the global search.</p>}
        <div className="portal-links">
          {links.map(([label, href]) => (
            <a key={label} href={href} target="_blank" rel="noopener noreferrer">
              {label} <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>
    </details>
  );
}

function Finder({ data, run, busy, modal, setModal, action, nav }) {
  const [search, setSearch] = useState("");
  const [includeOverseas, setIncludeOverseas] = useState(false);
  const [onlyUnstatedExperience, setOnlyUnstatedExperience] = useState(false);
  const [views, setViews] = useState({ india: "recommended", overseas: "all" });
  const [recent, setRecent] = useState(false);
  const region = includeOverseas ? "overseas" : "india";
  const regionJobs = data.jobs.filter(
    (job) =>
      job.region === region || (!includeOverseas && job.region === "mixed"),
  );
  const viewKey = onlyUnstatedExperience ? `${region}-unstated` : region;
  const view = views[viewKey] ?? "all";
  const [location, setLocation] = useState("");
  const [arrangement, setArrangement] = useState("");
  const [experienceYears, setExperienceYears] = useState("");
  const [opportunityPath, setOpportunityPath] = useState("");
  const experienceMonths =
    experienceYears === "" ? null : Number(experienceYears) * 12;
  const normalizeLocation = (value) =>
    value
      .toLowerCase()
      .trim()
      .replaceAll("bengaluru", "bangalore")
      .replaceAll("gurugram", "gurgaon");
  const lastDiscovery = data.last_discovery;
  const looking = data.discovery_running;
  const matchingJobs = regionJobs.filter((job) => {
    const training = job.job_fit.training;
    return (
      (!recent || postingDate(job).recent) &&
      (!location.trim() ||
        normalizeLocation(job.location).includes(
          normalizeLocation(location),
        )) &&
      (!arrangement || job.location_fit.mode === arrangement) &&
      (!opportunityPath ||
        (opportunityPath === "employee" && training.path === "employee" && training.training) ||
        (opportunityPath === "beginner" && training.beginner_quote) ||
        (opportunityPath === "conditional" && training.path === "conditional") ||
        (opportunityPath === "trainee" && ["trainee", "apprenticeship"].includes(training.placement)) ||
        (opportunityPath === "internship" && job.kind === "internship")) &&
      [job.title, job.location, job.company, job.kind]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase())
    );
  });
  const fresherJobs = matchingJobs.filter((job) => job.experience_fit.accepts_freshers);
  const filteredJobs = matchingJobs.filter((job) => {
    const minimum = job.experience_fit.minimum_months;
    if (onlyUnstatedExperience) return minimum === null;
    return experienceMonths === null || (minimum !== null && minimum <= experienceMonths);
  });
  const jobViews = {
    recommended: filteredJobs.filter((job) => job.job_fit.recommended),
    freshers: fresherJobs,
    review: filteredJobs.filter((job) => !job.job_fit.recommended),
    all: filteredJobs,
  };
  const jobs = jobViews[view]
    .sort(
      (a, b) =>
        Number(b.job_fit.recommended) - Number(a.job_fit.recommended) ||
        b.score - a.score ||
        Number(postingDate(b).recent) - Number(postingDate(a).recent),
    );
  return (
    <>
      <Panel
        title="Resume-based discovery"
        subtitle="Search connected job sources using this candidate's verified resume and preferences."
      >
        {data.profile ? (
          <div className="inset detail-meta">
            {data.resume_signals.roles.map((role) => (
              <Badge key={role} tone="violet">
                {role}
              </Badge>
            ))}
            {data.resume_signals.skills.slice(0, 12).map((skill) => (
              <Badge key={skill}>{skill}</Badge>
            ))}
            {!data.resume_signals.roles.length &&
              !data.resume_signals.skills.length && (
                <span>
                  No roles or recognized skills from the resume yet. You can add
                  target roles in Settings.
                </span>
              )}
          </div>
        ) : (
          <div className="inset">
            <Button icon={FileText} onClick={() => nav("Resume Studio")}>
              Upload or paste resume
            </Button>
          </div>
        )}
        {data.profile && (
          <details className="inset">
            <summary>Review resume analysis</summary>
            <div className="fit-section">
              <p>
                <strong>Sections recognized:</strong>{" "}
                {data.resume_signals.sections.join(", ") ||
                  "No standard headings found"}
              </p>
              {data.resume_signals.graduation && (
                <p>
                  <strong>Graduation in resume:</strong>{" "}
                  {data.resume_signals.graduation}
                </p>
              )}
              <ul>
                {Object.entries(data.resume_signals.evidence).map(
                  ([skill, entry]) => (
                    <li key={skill}>
                      <strong>{skill}</strong> · {entry.level} · {entry.source}.
                      “{entry.quote}”
                    </li>
                  ),
                )}
              </ul>
            </div>
          </details>
        )}
        {lastDiscovery && (looking || lastDiscovery.state !== "processing") && (
          <div className="inline-notice" role="status">
            {lastDiscovery.detail}
          </div>
        )}
        <JobPortalLinks
          includeOverseas={includeOverseas}
          targetRole={data.resume_signals.roles[0] || data.settings.roles[0]}
          opportunityPath={opportunityPath}
        />
      </Panel>
      <div className="finder-flow">
        <DiscoveryFlow data={data} nav={nav} />
      </div>
      <div className="toolbar discovery-toolbar">
        <div className="search-input">
          <Search size={17} />
          <input
            aria-label="Filter opportunities"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search roles or companies"
          />
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={recent}
            onChange={(event) => setRecent(event.target.checked)}
          />
          Posted in last 7 days
        </label>
        <div className="toolbar-actions">
          <Button
            icon={Search}
            disabled={
              !!busy ||
              looking ||
              !data.profile ||
              data.settings.agent === "stopped"
            }
            onClick={() => action("discover")}
          >
            {looking ? "Finding matches…" : "Find jobs from resume"}
          </Button>
          <Button
            variant="primary"
            icon={Plus}
            onClick={() => setModal({ type: "add-job" })}
          >
            Add opportunity
          </Button>
        </div>
      </div>
      <Panel title="Location and experience">
        <div className="opportunity-filters form">
          <Field label="City or region">
            <input
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder={includeOverseas ? "e.g. London" : "e.g. Chennai"}
            />
          </Field>
          <Field label="Work arrangement">
            <select
              value={arrangement}
              onChange={(event) => setArrangement(event.target.value)}
            >
              <option value="">Any arrangement</option>
              {workArrangements.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Experience years">
            <input
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              value={experienceYears}
              disabled={onlyUnstatedExperience}
              onChange={(event) => setExperienceYears(event.target.value)}
              placeholder="Any years"
              aria-describedby="opportunity-experience-help"
            />
            <small id="opportunity-experience-help">
              {onlyUnstatedExperience
                ? "The years filter is paused while viewing postings with no stated minimum."
                : "Enter 0 for roles that explicitly accept zero experience. Leave blank for any minimum."}
            </small>
          </Field>
          <Field label="Training and hiring path">
            <select value={opportunityPath} onChange={(event) => setOpportunityPath(event.target.value)}>
              <option value="">Any path</option>
              <option value="employee">Employee role with training</option>
              <option value="beginner">Beginner training</option>
              <option value="conditional">Possible full-time conversion</option>
              <option value="trainee">Trainee or apprenticeship</option>
              <option value="internship">Internship</option>
            </select>
          </Field>
        </div>
        <div className="filter-preferences">
          <label className="check">
            <input
              type="checkbox"
              checked={onlyUnstatedExperience}
              onChange={(event) => setOnlyUnstatedExperience(event.target.checked)}
            />
            Only unstated experience
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={includeOverseas}
              onChange={(event) => {
                setIncludeOverseas(event.target.checked);
                setLocation("");
              }}
            />
            Include overseas
          </label>
          <span>
            Showing: {includeOverseas ? "Outside India only" : "India"}
          </span>
          <span>
            Preferred: {data.settings.locations.join(", ") || "Any location"}
          </span>
          <button
            type="button"
            className="text-button"
            onClick={() => nav("Settings")}
          >
            Edit search preferences
          </button>
        </div>
      </Panel>
      <Panel
        title="Opportunities"
        subtitle={
          jobs.length +
          (includeOverseas ? " matches outside India" : " matches in India")
        }
      >
        <div className="tabs" aria-label="Opportunity views">
          {[
            ["recommended", `Recommended (${jobViews.recommended.length})`],
            ["freshers", `Freshers (${fresherJobs.length})`],
            ["review", `Needs review (${jobViews.review.length})`],
            ["all", "All saved"],
          ].map(([value, label]) => (
            <button
              type="button"
              key={value}
              aria-pressed={view === value}
              className={view === value ? "active" : ""}
              onClick={() => {
                if (value === "freshers") setOnlyUnstatedExperience(false);
                const key = value === "freshers" ? region : viewKey;
                setViews((previous) => ({ ...previous, [key]: value }));
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {jobs.length ? (
          <JobTable
            jobs={jobs}
            showFit
            select={(job) => setModal({ type: "job", id: job.id })}
          />
        ) : (
          <Empty
            title="No opportunities to show"
            action={
              <Button icon={Settings2} onClick={() => nav("Settings")}>
                Configure job boards
              </Button>
            }
          >
            {view === "freshers"
              ? "No saved jobs matching these filters explicitly welcome freshers or accept zero years of experience."
              : onlyUnstatedExperience
              ? "No saved postings with an unstated minimum match these filters."
              : regionJobs.length
              ? "Try changing the filters or check Needs review for listings with experience or evidence gaps."
              : includeOverseas
                ? "No saved roles have a confirmed location outside India. Run discovery to check your job boards."
                : "No saved roles have a confirmed India location. Run discovery to check your job boards."}
          </Empty>
        )}
      </Panel>
      {modal?.type === "add-job" && (
        <JobForm run={run} busy={busy} close={() => setModal(null)} />
      )}
      <JobModal
        data={data}
        run={run}
        busy={busy}
        modal={modal}
        setModal={setModal}
      />
    </>
  );
}
function JobModal({ data, run, busy, modal, setModal }) {
  const job =
    modal?.type === "job" && data.jobs.find((item) => item.id === modal.id);
  if (!job) return null;
  return (
    <JobDetails
      key={job.id}
      data={data}
      job={job}
      run={run}
      busy={busy}
      close={() => setModal(null)}
    />
  );
}
function JobDetails({ data, job, run, busy, close }) {
  const [edit, setEdit] = useState({
    status: job.status,
    interview_at: localInput(job.interview_at),
    interview_notes: job.interview_notes,
  });
  const [researchUrl, setResearchUrl] = useState("");
  const [researchNote, setResearchNote] = useState("");
  const [reviewed, setReviewed] = useState(null);
  const [reviewing, setReviewing] = useState(false);

  async function requestResume(event) {
    event.preventDefault();
    setReviewing(true);
    await run(
      "/jobs/" + job.id + "/specialized-resume",
      "POST",
      {
        sources: researchUrl.trim()
          ? [{ url: researchUrl.trim(), note: researchNote.trim() }]
          : [],
      },
      "Specialized resume reviewed and saved.",
      setReviewed,
    );
    setReviewing(false);
  }

  const activity = data.emails.filter((email) => email.job_id === job.id);
  return (
    <Modal title={job.title} close={close}>
      <div className="detail-meta">
        <strong>{job.company}</strong>
        <Badge tone={job.eligibility === "Eligible" ? "mint" : "amber"}>
          {job.score}% match
        </Badge>
        <span>{job.location || "Location unspecified"}</span>
        <span>{job.eligibility}</span>
      </div>
      <div className="detail-meta">
        <span>
          Recruiter: {job.recruiter || job.recruiter_email || "Unassigned"}
        </span>
        <span>Applied: {fmt(job.applied_at)}</span>
      </div>
      <OpportunityFit job={job} />
      <JobRequirements job={job} />
      <p className="long-text">{job.description || "No description saved."}</p>
      <div className="toolbar">
        <a className="button" href={job.url} target="_blank" rel="noreferrer">
          Application portal <ArrowUpRight size={16} />
        </a>
        <Button
          variant="primary"
          icon={Sparkles}
          disabled={
            !!busy ||
            data.settings.mode === "manual" ||
            data.settings.agent === "stopped"
          }
          onClick={() =>
            run(
              "/jobs/" + job.id + "/prepare",
              "POST",
              undefined,
              "",
              (result) => {
                setEdit({
                  ...edit,
                  status: result.drafted ? "Ready to Apply" : "Resume Prepared",
                });
              },
            )
          }
        >
          Prepare outreach
        </Button>
        {job.resume_id && (
          <Button
            type="button"
            icon={FileText}
            disabled={!!busy}
            onClick={() =>
              run(
                "/resumes/" + job.resume_id,
                "GET",
                undefined,
                "",
                setReviewed,
              )
            }
          >
            View resume review
          </Button>
        )}
      </div>
      <section className="fit-section" aria-label="Specialized resume">
        <h3>Specialized resume</h3>
        <p>
          Request a company-specific review before downloading. You can include
          a public hiring guide or candidate account.
        </p>
        <form className="form research-form" onSubmit={requestResume}>
          <Field label="Public example or guide URL">
            <input
              type="url"
              value={researchUrl}
              onChange={(event) => setResearchUrl(event.target.value)}
            />
          </Field>
          <Field label="What to consider from the example">
            <input
              value={researchNote}
              maxLength={500}
              disabled={!researchUrl}
              onChange={(event) => setResearchNote(event.target.value)}
            />
          </Field>
          <Button
            type="submit"
            variant="primary"
            icon={Sparkles}
            disabled={!!busy || !data.profile}
          >
            {reviewing
              ? "Researching and reviewing…"
              : "Request specialized resume"}
          </Button>
        </form>
        {reviewing && (
          <p role="status">
            Checking company guidance, resume evidence, layout and readable
            exports.
          </p>
        )}
        {reviewed && (
          <ResumeResult version={reviewed} profileId={data.profile_id} />
        )}
      </section>
      <form
        className="form detail-form"
        onSubmit={(event) => {
          event.preventDefault();
          run(
            "/jobs/" + job.id,
            "PATCH",
            { ...edit, interview_at: valueDate(edit.interview_at) },
            "Application updated.",
            close,
          );
        }}
      >
        <Field label="Application status">
          <Select
            name="status"
            value={edit}
            set={setEdit}
            options={data.statuses}
          />
        </Field>
        <Field label="Interview time">
          <Input
            name="interview_at"
            value={edit}
            set={setEdit}
            type="datetime-local"
          />
        </Field>
        <Field label="Interview notes" wide>
          <textarea
            rows={3}
            value={edit.interview_notes}
            onChange={(event) =>
              setEdit({ ...edit, interview_notes: event.target.value })
            }
          />
        </Field>
        <Button disabled={!!busy}>Save progress</Button>
      </form>
      {activity.length > 0 && (
        <div className="detail-form">
          <h3>Email history</h3>
          {activity.map((email) => (
            <details key={email.id}>
              <summary>
                {email.subject} · {email.state}
              </summary>
              <p className="long-text">{email.body}</p>
            </details>
          ))}
        </div>
      )}
    </Modal>
  );
}

function Tracker({ data, run, busy, modal, setModal }) {
  const move = (event, status) => {
    event.preventDefault();
    const id = Number(
      event.dataTransfer.getData("application/x-careerpilot-job"),
    );
    if (id && data.jobs.some((job) => job.id === id))
      run("/jobs/" + id, "PATCH", { status }, "Application moved.");
  };
  return (
    <>
      <div className="toolbar">
        <span className="muted">
          Drag a card to update its stage. Open a card to choose a specific
          status.
        </span>
        <a
          className="button"
          href={profileDownload("/api/export", data.profile_id)}
        >
          <ArrowDownToLine size={16} /> Export XLSX
        </a>
      </div>
      <div className="kanban">
        {groups.map(([label, statuses]) => {
          const items = data.jobs.filter((job) =>
            statuses.includes(job.status),
          );
          return (
            <section
              key={label}
              className="lane"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => move(event, statuses[0])}
            >
              <h2>
                {label} <Badge>{items.length}</Badge>
              </h2>
              {items.map((job) => (
                <button
                  key={job.id}
                  className="kanban-card"
                  draggable
                  onDragStart={(event) =>
                    event.dataTransfer.setData(
                      "application/x-careerpilot-job",
                      String(job.id),
                    )
                  }
                  onClick={() => setModal({ type: "job", id: job.id })}
                >
                  <strong>{job.title}</strong>
                  <span>{job.company}</span>
                  <Badge tone="violet">{job.status}</Badge>
                </button>
              ))}
            </section>
          );
        })}
      </div>
      <JobModal
        data={data}
        run={run}
        busy={busy}
        modal={modal}
        setModal={setModal}
      />
    </>
  );
}

function ResumeResult({ version, profileId, compare = false }) {
  const review = version.review;
  const reviewed = !!review?.checks?.length;
  const exports = reviewed ? review.exports : ["pdf", "docx"];
  return (
    <div className="resume-reviewed">
      {reviewed && (
        <>
          <h3>Resume review</h3>
          <ul className="review-passes">
            {review.checks.map(({ name, status, detail }) => (
              <li key={name}>
                <strong>{name}</strong>{" "}
                <Badge tone={status === "pass" ? "mint" : "amber"}>
                  {status === "pass" ? "Checked" : "Review"}
                </Badge>
                <p>{detail}</p>
              </li>
            ))}
          </ul>
          <details open>
            <summary>Company research and application format</summary>
            {review.format_evidence.map((line) => (
              <p key={line}>Posting: “{line}”</p>
            ))}
            <ul>
              {review.sources.map((source) => (
                <li key={source.url}>
                  <a href={source.url} target="_blank" rel="noreferrer">
                    {source.title}
                  </a>{" "}
                  · {source.kind}
                  {source.note && <p>{source.note}</p>}
                </li>
              ))}
            </ul>
            {review.search_completed &&
              !review.sources.some(
                (source) => source.kind === "Public candidate account",
              ) && (
                <p>
                  No public first-person candidate accounts were found in the
                  sources searched.
                </p>
              )}
            {!review.search_completed && (
              <p>
                Automatic public search wasn’t available for this review. These
                searches open in your browser.
              </p>
            )}
            <div className="toolbar">
              {review.search_links.map((link) => (
                <a
                  key={link.url}
                  className="button"
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {link.title} <ArrowUpRight size={14} />
                </a>
              ))}
            </div>
            <small>
              Candidate accounts and examples describe individual experiences.
              Follow the employer’s posting and upload instructions.
            </small>
          </details>
          <details open>
            <summary>How to prepare for this role</summary>
            <ul>
              {review.coaching.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </details>
        </>
      )}
      <div className={compare ? "comparison" : ""}>
        {compare && (
          <div>
            <h3>Master resume</h3>
            <pre>{version.original}</pre>
          </div>
        )}
        <div>
          <h3>{reviewed ? "Final resume text" : "Tailored resume"}</h3>
          <pre>{version.tailored}</pre>
        </div>
      </div>
      {reviewed && review.format_evidence.length > 0 && (
        <p>
          {review.recommended_exports.length
            ? "Checked export matching the posting: " +
              review.recommended_exports
                .map((item) => item.toUpperCase())
                .join(", ")
            : "Check the employer’s upload form before submitting either export."}
        </p>
      )}
      <div className="toolbar">
        {exports.map((kind) => (
          <a
            key={kind}
            className="button"
            href={profileDownload(
              "/api/resumes/" + version.id + "/" + kind,
              profileId,
            )}
          >
            <ArrowDownToLine size={16} /> {kind.toUpperCase()}
          </a>
        ))}
      </div>
    </div>
  );
}

function Resumes({ data, run, busy }) {
  const [review, setReview] = useState(null);
  const [version, setVersion] = useState(null);
  const [uploadError, setUploadError] = useState("");
  const [importing, setImporting] = useState(false);
  const upload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    event.target.value = "";
    setUploadError("");
    setImporting(true);
    await run(
      "/profile",
      "POST",
      form,
      "Resume text extracted. Review it before saving.",
      setReview,
      setUploadError,
    );
    setImporting(false);
  };
  return (
    <div className="stack">
      <Panel
        title="Master resume"
        subtitle={
          data.profile
            ? data.profile.filename +
              " · verified " +
              fmt(data.profile.verified_at)
            : "PDF, DOCX or TXT · up to 15 MB"
        }
        action={
          <div className="toolbar resume-import-actions">
            <Button
              type="button"
              disabled={!!busy}
              onClick={() => {
                setReview({ filename: "Pasted resume", text: "" });
                setUploadError("");
              }}
            >
              Paste resume text
            </Button>
            <label className="button primary file-button">
              <Plus size={16} /> Upload resume
              <input
                type="file"
                aria-label="Upload resume"
                accept=".pdf,.docx,.txt"
                onChange={upload}
                disabled={!!busy}
              />
            </label>
          </div>
        }
      >
        {importing && (
          <div className="inline-notice" role="status">
            Reading your resume. Scanned pages may take a few seconds.
          </div>
        )}
        {uploadError && (
          <div className="inline-notice" role="alert">
            {uploadError}
          </div>
        )}
        {review ? (
          <form
            className="form"
            onSubmit={(event) => {
              event.preventDefault();
              run(
                "/profile",
                "PUT",
                review,
                "Master resume verified and saved.",
                () => setReview(null),
              );
            }}
          >
            <Field label={"Review resume text · " + review.filename} wide>
              <textarea
                rows={12}
                required
                maxLength={30000}
                value={review.text}
                onChange={(event) =>
                  setReview({ ...review, text: event.target.value })
                }
              />
            </Field>
            <Button variant="primary" icon={ShieldCheck} disabled={!!busy}>
              Verify and save
            </Button>
            <Button
              type="button"
              disabled={!!busy}
              onClick={() => setReview(null)}
            >
              Cancel
            </Button>
          </form>
        ) : data.profile ? (
          <details className="inset">
            <summary>View verified text</summary>
            <pre>{data.profile.text}</pre>
          </details>
        ) : (
          <Empty icon={FileText} title="Upload your first resume">
            Check the extracted text before it becomes the source for tailored
            applications.
          </Empty>
        )}
      </Panel>
      <Panel title="Tailored versions">
        {data.resumes.length ? (
          <div className="items">
            {data.resumes.map((resume) => (
              <button
                className="item clickable"
                key={resume.id}
                onClick={() =>
                  run("/resumes/" + resume.id, "GET", undefined, "", (result) =>
                    setVersion({ ...result, title: resume.title }),
                  )
                }
              >
                <div>
                  <strong>{resume.title}</strong>
                  <small>
                    {resume.company} · Version {resume.id} ·{" "}
                    {fmt(resume.created_at)}
                  </small>
                </div>
                <ArrowRight size={17} />
              </button>
            ))}
          </div>
        ) : (
          <Empty icon={FileText} title="No tailored resumes yet">
            Open a saved job in Opportunity Finder and request a specialized
            resume.
          </Empty>
        )}
      </Panel>
      {version && (
        <Modal
          title={version.title + " · Version " + version.id}
          close={() => setVersion(null)}
        >
          <ResumeResult version={version} profileId={data.profile_id} compare />
        </Modal>
      )}
    </div>
  );
}

function Emails({ data, run, busy, action }) {
  const [filter, setFilter] = useState("All");
  const [selected, setSelected] = useState(null);
  const item = data.emails.find((entry) => entry.id === selected);
  const items = data.emails.filter(
    (email) =>
      ({
        All: true,
        Drafts: email.state === "draft",
        Scheduled: email.state === "queued",
        Sent: email.state === "sent",
        Received: email.direction === "in",
        Review: ["sending", "uncertain"].includes(email.state),
      })[filter],
  );
  return (
    <Panel
      title="Outreach and replies"
      action={
        <Button
          icon={Radio}
          disabled={!!busy || !data.gmail || data.settings.agent !== "running"}
          onClick={() => action("replies")}
        >
          Check Gmail replies
        </Button>
      }
    >
      {!data.gmail && (
        <div className="inline-notice">
          <Mail size={17} /> Gmail disconnected. Drafts and scheduled messages
          stay in CareerPilot until you connect Gmail.
        </div>
      )}
      <div className="tabs">
        {["All", "Drafts", "Scheduled", "Sent", "Received", "Review"].map(
          (name) => (
            <button
              key={name}
              className={filter === name ? "active" : ""}
              onClick={() => setFilter(name)}
            >
              {name}
            </button>
          ),
        )}
      </div>
      {items.length ? (
        <div className="items">
          {items.map((email) => (
            <button
              className="item clickable"
              key={email.id}
              onClick={() => setSelected(email.id)}
            >
              <div>
                <strong>{email.subject}</strong>
                <small>
                  {email.company} · {email.recipient}
                  {email.scheduled_at && email.state === "queued"
                    ? " · " + fmt(email.scheduled_at)
                    : ""}
                </small>
              </div>
              <Badge tone={email.direction === "in" ? "mint" : "violet"}>
                {email.state}
              </Badge>
            </button>
          ))}
        </div>
      ) : (
        <Empty icon={Mail} title="No messages here">
          Outreach drafts and recruiter replies appear here as you use the
          agent.
        </Empty>
      )}
      {item && (
        <EmailDetails
          profileId={data.profile_id}
          key={item.id + ":" + item.state}
          item={item}
          run={run}
          busy={busy}
          close={() => setSelected(null)}
        />
      )}
    </Panel>
  );
}
function EmailDetails({ item, run, busy, close, profileId }) {
  const [copy, setCopy] = useState({ subject: item.subject, body: item.body });
  const [date, setDate] = useState("");
  const [changed, setChanged] = useState(false);
  const path = "/emails/" + item.id;
  return (
    <Modal
      title={item.direction === "in" ? "Recruiter reply" : "Outreach email"}
      close={close}
    >
      <div className="detail-meta">
        <Badge tone="violet">{item.state}</Badge>
        <span>
          {item.direction === "in" ? "From" : "To"} {item.recipient}
        </span>
        <span>{fmt(item.sent_at || item.created_at)}</span>
      </div>
      {item.last_error && (
        <div className="inline-notice">{item.last_error}</div>
      )}
      {item.resume_id && (
        <a
          className="text-button"
          href={profileDownload(
            "/api/resumes/" + item.resume_id + "/pdf",
            profileId,
          )}
        >
          Download attached resume <ArrowDownToLine size={14} />
        </a>
      )}
      {item.state === "draft" ? (
        <>
          <form
            className="form detail-form"
            onSubmit={(event) => {
              event.preventDefault();
              run(path, "PATCH", copy, "Draft updated.", () =>
                setChanged(false),
              );
            }}
          >
            <Field label="Subject" wide>
              <input
                required
                value={copy.subject}
                onChange={(event) => {
                  setCopy({ ...copy, subject: event.target.value });
                  setChanged(true);
                }}
              />
            </Field>
            <Field label="Message" wide>
              <textarea
                required
                rows={9}
                value={copy.body}
                onChange={(event) => {
                  setCopy({ ...copy, body: event.target.value });
                  setChanged(true);
                }}
              />
            </Field>
            <Button disabled={!!busy || !changed}>Save draft</Button>
          </form>
          <form
            className="form detail-form"
            onSubmit={(event) => {
              event.preventDefault();
              run(
                path + "/approve",
                "POST",
                { scheduled_at: valueDate(date) },
                "Email queued.",
                close,
              );
            }}
          >
            <Field label="Schedule time (optional)">
              <input
                type="datetime-local"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </Field>
            <Button variant="primary" icon={Send} disabled={!!busy || changed}>
              Approve and queue
            </Button>
          </form>
        </>
      ) : (
        <>
          <h3>{item.subject}</h3>
          <pre>{item.body}</pre>
          {item.state === "queued" && (
            <Button
              disabled={!!busy}
              onClick={() =>
                run(
                  path + "/cancel",
                  "POST",
                  undefined,
                  "Returned to drafts.",
                  close,
                )
              }
            >
              Return to drafts
            </Button>
          )}
        </>
      )}
    </Modal>
  );
}

function Companies({ data, run, busy }) {
  const [editing, setEditing] = useState(null);
  return (
    <Panel
      title="Companies"
      action={
        <Button
          variant="primary"
          icon={Plus}
          onClick={() => setEditing(emptyCompany)}
        >
          Add company
        </Button>
      }
    >
      {data.companies.length ? (
        <div className="items">
          {data.companies.map((company) => (
            <button
              className="item clickable"
              key={company.id}
              onClick={() => setEditing(company)}
            >
              <div>
                <strong>{company.name}</strong>
                <small>{company.email || "No recruiter email"}</small>
              </div>
              <div className="detail-meta">
                <Badge tone={company.verified ? "mint" : "amber"}>
                  {company.verified ? "Verified" : "Unverified"}
                </Badge>
                <Badge>
                  {company.policy === "email" ? "Email allowed" : "Portal only"}
                </Badge>
                <ArrowRight size={16} />
              </div>
            </button>
          ))}
        </div>
      ) : (
        <Empty icon={Building2} title="No companies saved">
          Companies appear as you add or discover opportunities.
        </Empty>
      )}
      {editing && (
        <CompanyForm
          key={editing.id || "new"}
          item={editing}
          run={run}
          busy={busy}
          close={() => setEditing(null)}
        />
      )}
    </Panel>
  );
}
function CompanyForm({ item, run, busy, close }) {
  const [company, setCompany] = useState({
    ...item,
    verified: !!item.verified,
  });
  return (
    <Modal
      title={item.id ? "Edit recruiting contact" : "Add company"}
      close={close}
    >
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          const payload = Object.fromEntries(
            Object.keys(emptyCompany).map((key) => [key, company[key]]),
          );
          run(
            "/companies" + (item.id ? "/" + item.id : ""),
            item.id ? "PUT" : "POST",
            payload,
            "Company saved.",
            close,
          );
        }}
      >
        <Field label="Company name">
          <Input name="name" value={company} set={setCompany} required />
        </Field>
        <Field label="Company website">
          <Input name="website" value={company} set={setCompany} type="url" />
        </Field>
        <Field label="Recruiter">
          <Input name="recruiter" value={company} set={setCompany} />
        </Field>
        <Field label="Recruiting email">
          <Input name="email" value={company} set={setCompany} type="email" />
        </Field>
        <Field label="Public or authorized source URL" wide>
          <Input
            name="evidence"
            value={company}
            set={setCompany}
            type="url"
            required={company.verified}
          />
        </Field>
        <Field label="Application policy">
          <Select
            name="policy"
            value={company}
            set={setCompany}
            options={[
              ["portal", "Portal only"],
              ["email", "Email allowed"],
            ]}
          />
        </Field>
        <label className="check">
          <input
            type="checkbox"
            checked={company.verified}
            onChange={(event) =>
              setCompany({ ...company, verified: event.target.checked })
            }
          />{" "}
          I verified this address against the source
        </label>
        <Button variant="primary" disabled={!!busy}>
          Save company
        </Button>
      </form>
    </Modal>
  );
}

function Interviews({ data, run, busy, modal, setModal }) {
  const items = data.jobs
    .filter((job) => job.status === "Interview invited" || job.interview_at)
    .sort((a, b) =>
      (a.interview_at || "z").localeCompare(b.interview_at || "z"),
    );
  return (
    <Panel title="Interviews">
      {items.length ? (
        <div className="items">
          {items.map((job) => (
            <button
              className="item clickable"
              key={job.id}
              onClick={() => setModal({ type: "job", id: job.id })}
            >
              <div>
                <strong>{job.title}</strong>
                <small>
                  {job.company} ·{" "}
                  {job.interview_at ? fmt(job.interview_at) : "Time pending"}
                </small>
              </div>
              <Badge>{job.status}</Badge>
            </button>
          ))}
        </div>
      ) : (
        <Empty icon={CalendarDays} title="No interviews on the calendar">
          Schedule an interview from the application card when you receive an
          invitation.
        </Empty>
      )}
      <JobModal
        data={data}
        run={run}
        busy={busy}
        modal={modal}
        setModal={setModal}
      />
    </Panel>
  );
}

function Workflow({ data, action, busy, nav }) {
  const [selected, setSelected] = useState("");
  const [runFilter, setRunFilter] = useState("");
  // The latest discovery steps can outlast the API's recent activity window.
  const events = [
    ...new Map(
      [...data.discovery_flow, ...data.events].map((event) => [
        event.id,
        event,
      ]),
    ).values(),
  ].sort((a, b) => b.id - a.id);
  const live = runFilter
    ? events.filter((event) => event.run_id === runFilter)
    : events;
  const last = Object.fromEntries(
    [...live].reverse().map((event) => [event.step, event]),
  );
  const stepEvents = live.filter((event) => event.step === selected);
  const runs = [
    ...new Set(events.map((event) => event.run_id).filter(Boolean)),
  ];
  return (
    <div className="stack">
      <Panel
        title="Workflow network"
        subtitle="Follow live signals across the workflow. Select a node to see its activity."
        action={
          <Button
            icon={Search}
            disabled={
              !!busy ||
              data.discovery_running ||
              data.settings.agent === "stopped"
            }
            onClick={() => {
              setRunFilter("");
              action("discover");
            }}
          >
            {data.discovery_running ? "Finding matches…" : "Run discovery"}
          </Button>
        }
      >
        <WorkflowNetwork
          last={last}
          selected={selected}
          onSelect={setSelected}
          running={data.discovery_running}
          discoveryRunId={data.last_discovery?.run_id}
          historical={!!runFilter}
        />
      </Panel>
      <div className="overview-grid">
        <Panel
          title={selected || "Node details"}
          subtitle={
            selected
              ? networkStatus[last[selected]?.state] || "Waiting"
              : "Select a node in the network"
          }
        >
          {stepEvents.length > 0 && (
            <div className="items">
              {stepEvents.slice(0, 5).map((item) => (
                <div className="item" key={item.id}>
                  <div>
                    <strong>{item.detail}</strong>
                    <small>{fmt(item.created_at)}</small>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
        <AgentCard data={data} action={action} busy={busy} nav={nav} />
      </div>
      <Panel
        title="Activity log"
        action={
          <select
            aria-label="Filter activity by run"
            value={runFilter}
            onChange={(event) => setRunFilter(event.target.value)}
          >
            <option value="">All runs</option>
            {runs.map((run) => (
              <option key={run} value={run}>
                Run {run.slice(0, 8)}
              </option>
            ))}
          </select>
        }
      >
        {live.length ? (
          <div className="items">
            {live.slice(0, 35).map((item) => (
              <div className="item" key={item.id}>
                <div>
                  <strong>{item.step}</strong>
                  <small>
                    {item.detail} · {fmt(item.created_at)}
                  </small>
                </div>
                <Badge
                  tone={
                    item.state === "complete"
                      ? "mint"
                      : item.state === "failed"
                        ? "rose"
                        : "amber"
                  }
                >
                  {item.state}
                </Badge>
              </div>
            ))}
          </div>
        ) : (
          <Empty icon={Radio} title="Waiting for activity">
            Run discovery to see your first workflow events.
          </Empty>
        )}
      </Panel>
    </div>
  );
}

function Analytics({ data }) {
  const [range, setRange] = useState(7);
  const applied = data.jobs.filter((job) => job.applied_at);
  const replied = new Set(
    data.emails
      .filter(
        (email) =>
          email.direction === "in" && email.state !== "Awaiting response",
      )
      .map((email) => email.job_id),
  );
  const hasResponse = (job) =>
    replied.has(job.id) ||
    (!sentStatuses.has(job.status) && data.statuses.indexOf(job.status) > 3);
  const conversion = [
    ["Discovered", data.jobs.length],
    ["Applied", applied.length],
    ["Recruiter response", applied.filter(hasResponse).length],
    [
      "Interview",
      applied.filter(
        (job) => job.status === "Interview invited" || job.interview_at,
      ).length,
    ],
    ["Offer", applied.filter((job) => job.status === "Offer received").length],
  ];
  return (
    <div className="stack">
      <Panel
        title="Application activity"
        action={<Range range={range} setRange={setRange} />}
      >
        <ActivityChart data={data} range={range} />
      </Panel>
      <div className="split">
        <Panel
          title="Application conversion"
          subtitle="Counts by recorded milestone"
        >
          <div className="bars">
            {conversion.map(([name, count]) => (
              <div key={name}>
                <span>{name}</span>
                <progress value={count} max={Math.max(1, data.jobs.length)} />
                <strong>{count}</strong>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Applications by opportunity type">
          <div className="bars">
            {["internship", "full-time", "part-time", "unknown"].map((kind) => {
              const count = applied.filter((job) => job.kind === kind).length;
              return (
                <div key={kind}>
                  <span>{kind}</span>
                  <progress max={Math.max(1, applied.length)} value={count} />
                  <strong>{count}</strong>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
      <Panel title="Company response rates">
        {data.companies.some((company) =>
          applied.some((job) => job.company_id === company.id),
        ) ? (
          <div className="items">
            {data.companies.map((company) => {
              const apps = applied.filter(
                (job) => job.company_id === company.id,
              );
              if (!apps.length) return null;
              const responses = apps.filter(hasResponse).length;
              return (
                <div className="item" key={company.id}>
                  <div>
                    <strong>{company.name}</strong>
                    <small>
                      {responses} responses · {apps.length} applications
                    </small>
                  </div>
                  <Badge tone="mint">
                    {Math.round((responses * 100) / apps.length)}%
                  </Badge>
                </div>
              );
            })}
          </div>
        ) : (
          <Empty
            icon={ChartNoAxesCombined}
            title="No applications recorded yet"
          >
            Company response rates appear after applications are sent or
            recorded.
          </Empty>
        )}
      </Panel>
    </div>
  );
}

function Preferences({ data, run, busy }) {
  const [value, set] = useState(() => ({
    ...data.settings,
    ...Object.fromEntries(
      [
        "roles",
        "locations",
        "types",
        "greenhouse",
        "lever",
        "ashby",
        "smartrecruiters",
      ].map((key) => [key, data.settings[key].join(", ")]),
    ),
  }));
  const numberFields = [
    ["graduation", "Graduation year"],
    ["daily_limit", "Daily email limit"],
    ["weekly_limit", "Weekly email limit"],
    ["cooldown_days", "Company cooldown (days)"],
    ["reply_minutes", "Reply checks (minutes)"],
    ["discovery_minutes", "Discovery interval (minutes)"],
  ];
  function save(event) {
    event.preventDefault();
    const body = { ...value };
    delete body.agent;
    body.experience_months =
      body.experience_months === "" ? -1 : Number(body.experience_months);
    for (const [key] of numberFields) body[key] = Number(body[key]);
    for (const key of [
      "roles",
      "locations",
      "types",
      "greenhouse",
      "lever",
      "ashby",
      "smartrecruiters",
    ])
      body[key] = body[key]
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    run("/settings", "POST", body, "Preferences saved.");
  }
  return (
    <form className="stack" onSubmit={save}>
      <Panel title="Candidate preferences">
        <div className="form">
          {[
            ["name", "Full name"],
            ["email", "Email"],
            ["degree", "Degree"],
            ["experience", "Experience level"],
            ["roles", "Target roles, comma-separated"],
            ["locations", "Locations, comma-separated"],
            ["types", "Opportunity types, comma-separated"],
          ].map(([key, label]) => (
            <Field key={key} label={label} wide={key === "roles"}>
              <Input
                name={key}
                value={value}
                set={set}
                type={key === "email" ? "email" : "text"}
              />
            </Field>
          ))}
          <Field label="Relevant experience (months)">
            <Input
              name="experience_months"
              value={{
                ...value,
                experience_months:
                  value.experience_months === -1 ? "" : value.experience_months,
              }}
              set={set}
              type="number"
              min={0}
              max={720}
              placeholder="Leave blank if unspecified"
            />
          </Field>
          <Field label="Graduation year">
            <Input
              name="graduation"
              value={{ ...value, graduation: value.graduation || "" }}
              set={set}
              type="number"
              min={1900}
              max={2200}
            />
          </Field>
        </div>
      </Panel>
      <Panel
        title="Discovery boards"
        subtitle="Search the included public boards and add companies relevant to this candidate."
      >
        <div className="form">
          <label className="check wide">
            <input
              type="checkbox"
              checked={value.starter_boards}
              onChange={(event) =>
                set({ ...value, starter_boards: event.target.checked })
              }
            />
            Include the built-in starter boards
          </label>
          <Field label="Greenhouse slugs, comma-separated">
            <Input name="greenhouse" value={value} set={set} />
          </Field>
          <Field label="Lever slugs, comma-separated">
            <Input name="lever" value={value} set={set} />
          </Field>
          <Field label="Ashby slugs, comma-separated">
            <Input name="ashby" value={value} set={set} />
          </Field>
          <Field label="SmartRecruiters board names, comma-separated">
            <Input name="smartrecruiters" value={value} set={set} />
          </Field>
        </div>
        <div className="inset muted">
          Adzuna{" "}
          {data.adzuna
            ? "connected"
            : "optional · connect in .env to search more employers and industries"}
        </div>
      </Panel>
      <Panel title="Agent and outreach">
        <div className="form">
          <Field label="Operating mode">
            <Select
              name="mode"
              value={value}
              set={set}
              options={Object.entries(modeNames)}
            />
          </Field>
          <Field label="Timezone (IANA name)">
            <Input name="timezone" value={value} set={set} required />
          </Field>
          {numberFields.slice(1).map(([key, label]) => (
            <Field label={label} key={key}>
              <Input
                name={key}
                value={value}
                set={set}
                type="number"
                required
              />
            </Field>
          ))}
          <Field label="Sending window starts">
            <Input
              name="window_start"
              value={value}
              set={set}
              type="time"
              required
            />
          </Field>
          <Field label="Sending window ends">
            <Input
              name="window_end"
              value={value}
              set={set}
              type="time"
              required
            />
          </Field>
          <label className="check">
            <input
              type="checkbox"
              checked={value.tailoring}
              onChange={(event) =>
                set({ ...value, tailoring: event.target.checked })
              }
            />{" "}
            Tailor resume to the job
          </label>
        </div>
      </Panel>
      <Panel
        title="Gmail connection"
        action={
          <Badge tone={data.gmail ? "mint" : "amber"}>
            {data.gmail ? "Token configured" : "Disconnected"}
          </Badge>
        }
      >
        <div className="inset muted">
          Authorize a Gmail desktop OAuth client from the project folder with{" "}
          <code>python -m backend.gmail --profile {data.profile_id}</code> using
          the project virtual environment.
        </div>
      </Panel>
      <div>
        <Button variant="primary" icon={Check} disabled={!!busy}>
          Save preferences
        </Button>
      </div>
    </form>
  );
}

createRoot(document.getElementById("root")).render(<App />);
