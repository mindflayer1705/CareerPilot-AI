import { useEffect, useRef, useState } from "react";
import "./workflow-network.css";

const layers = [
  [
    "Input",
    [
      ["Scheduled Agent Start", "Start agent"],
      ["Load User Preferences", "Preferences"],
      ["Match Master Resume", "Master resume"],
    ],
  ],
  [
    "Discovery",
    [
      ["Discover Opportunities", "Job sources"],
      ["Check Job Eligibility", "Eligibility"],
      ["Check Duplicate Applications", "Duplicate check"],
      ["Save Matching Opportunities", "Save matches"],
    ],
  ],
  [
    "Application",
    [
      ["Verify Recruiter Contact", "Recruiter check"],
      ["Company Application Policy", "Application policy"],
      ["Analyze Job Description", "Read job posting"],
      ["Generate Tailored Resume", "Tailor resume"],
      ["Validate Resume Claims", "Validate claims"],
    ],
  ],
  [
    "Outreach",
    [
      ["Save ATS Application Link", "Save apply link"],
      ["Compose Outreach Email", "Draft email"],
      ["Approval or Auto-Send Queue", "Approval queue"],
      ["Send Email", "Send email"],
    ],
  ],
  [
    "Results",
    [
      ["Update Application Database", "Track application"],
      ["Monitor Recruiter Replies", "Check replies"],
      ["Classify Response", "Classify reply"],
      ["Update Dashboard", "Refresh dashboard"],
    ],
  ],
];

const routes = [
  ["Scheduled Agent Start", "Load User Preferences"],
  ["Load User Preferences", "Discover Opportunities"],
  ["Load User Preferences", "Match Master Resume"],
  ["Match Master Resume", "Discover Opportunities"],
  ["Match Master Resume", "Generate Tailored Resume"],
  ["Discover Opportunities", "Check Job Eligibility"],
  ["Check Job Eligibility", "Check Duplicate Applications"],
  ["Check Job Eligibility", "Save Matching Opportunities"],
  ["Check Duplicate Applications", "Verify Recruiter Contact"],
  ["Save Matching Opportunities", "Update Dashboard"],
  ["Verify Recruiter Contact", "Company Application Policy"],
  ["Company Application Policy", "Save ATS Application Link"],
  ["Company Application Policy", "Analyze Job Description"],
  ["Analyze Job Description", "Generate Tailored Resume"],
  ["Generate Tailored Resume", "Validate Resume Claims"],
  ["Validate Resume Claims", "Compose Outreach Email"],
  ["Save ATS Application Link", "Update Dashboard"],
  ["Compose Outreach Email", "Approval or Auto-Send Queue"],
  ["Approval or Auto-Send Queue", "Send Email"],
  ["Send Email", "Update Application Database"],
  ["Update Application Database", "Monitor Recruiter Replies"],
  ["Monitor Recruiter Replies", "Classify Response"],
  ["Classify Response", "Update Dashboard"],
];

export const networkStatus = {
  waiting: "Waiting",
  processing: "In progress",
  analyzing: "Analyzing",
  complete: "Complete",
  review: "Needs review",
  failed: "Failed",
};

const discoverySteps = new Set([
  "Scheduled Agent Start",
  "Discover Opportunities",
  "Check Job Eligibility",
  "Save Matching Opportunities",
]);
const statusMarks = [
  ["waiting", "Waiting"],
  ["processing", "Active"],
  ["complete", "Complete"],
  ["review", "Review"],
  ["failed", "Failed"],
];

function curve(a, b, bias = 0) {
  const span = Math.max(28, Math.abs(b.x - a.x) * 0.44);
  const direction = b.x >= a.x ? 1 : -1;
  return [
    a,
    { x: a.x + direction * span, y: a.y + bias },
    { x: b.x - (a.x === b.x ? -1 : direction) * span, y: b.y - bias },
    b,
  ];
}

function stroke(ctx, path, color, width = 1) {
  const [a, b, c, d] = path;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.bezierCurveTo(b.x, b.y, c.x, c.y, d.x, d.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function pointAt(path, t) {
  const u = 1 - t;
  const weights = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3];
  return path.reduce(
    (point, node, i) => ({
      x: point.x + node.x * weights[i],
      y: point.y + node.y * weights[i],
    }),
    { x: 0, y: 0 },
  );
}

function drawNetwork(canvas, field, active) {
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const activeSet = new Set(active);
  let frame = 0;
  let width = 0;
  let height = 0;
  let ink;
  let lit = [];

  function layout() {
    const bounds = field.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    if (!width || !height) return;
    const points = new Map(
      [...field.querySelectorAll("[data-network-step]")].map((node) => {
        const rect = node.getBoundingClientRect();
        return [
          node.dataset.networkStep,
          {
            x: rect.left - bounds.left + rect.width / 2,
            y: rect.top - bounds.top + rect.height / 2,
          },
        ];
      }),
    );
    if (points.size === 0) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ink = document.createElement("canvas");
    ink.width = canvas.width;
    ink.height = canvas.height;
    const base = ink.getContext("2d");
    base.scale(ratio, ratio);

    // Faint fibers form the layered backdrop; bright edges follow workflow connections.
    for (let column = 0; column < layers.length - 1; column++) {
      layers[column][1].forEach(([from], row) => {
        layers[column + 1][1].forEach(([to], targetRow) => {
          const a = points.get(from);
          const b = points.get(to);
          for (const offset of [-12, 0, 12]) {
            const bias = offset + (row - targetRow) * 2;
            stroke(
              base,
              curve(a, b, bias),
              offset ? "#338bd221" : "#4ca6df38",
              offset ? 0.55 : 0.75,
            );
          }
        });
      });
    }
    lit = [];
    routes.forEach(([from, to], index) => {
      const path = curve(points.get(from), points.get(to));
      const live = activeSet.has(from) || activeSet.has(to);
      stroke(base, path, live ? "#77ceffac" : "#4187bb65", live ? 1.35 : 0.9);
      if (live) lit.push({ path, offset: index * 0.173 });
    });
    paint(performance.now());
  }

  function paint(time) {
    cancelAnimationFrame(frame);
    if (!ink || !width || !height) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(ink, 0, 0);
    if (!motion.matches && lit.length) {
      context.save();
      context.scale(canvas.width / width, canvas.height / height);
      context.shadowColor = "#3ac3ff";
      context.shadowBlur = 9;
      lit.forEach(({ path, offset }) => {
        for (const shift of [0, 0.46]) {
          const p = pointAt(path, (time / 1650 + offset + shift) % 1);
          context.beginPath();
          context.arc(p.x, p.y, 2, 0, Math.PI * 2);
          context.fillStyle = "#abeaff";
          context.fill();
        }
      });
      context.restore();
      frame = requestAnimationFrame(paint);
    }
  }

  const resize = new ResizeObserver(layout);
  const updateMotion = () => paint(performance.now());
  resize.observe(field);
  motion.addEventListener("change", updateMotion);
  layout();
  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    motion.removeEventListener("change", updateMotion);
  };
}

export default function WorkflowNetwork({
  last,
  selected,
  onSelect,
  running,
  discoveryRunId,
  historical,
}) {
  const field = useRef(null);
  const canvas = useRef(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 2000);
    return () => clearInterval(timer);
  }, []);

  function live(step) {
    const event = last[step];
    if (
      !event ||
      historical ||
      !["analyzing", "processing"].includes(event.state)
    )
      return false;
    if (discoverySteps.has(step))
      return running && event.run_id === discoveryRunId;
    return now - Date.parse(event.created_at) < 30000;
  }

  const active = layers
    .flatMap(([, steps]) => steps.map(([step]) => step))
    .filter(live)
    .join("|");
  useEffect(
    () =>
      drawNetwork(
        canvas.current,
        field.current,
        active ? active.split("|") : [],
      ),
    [active],
  );

  return (
    <>
      <div
        className="network-scroll"
        role="region"
        aria-label="Workflow network, scroll horizontally for more stages"
        tabIndex={0}
      >
        <div className="network-field" ref={field}>
          <canvas ref={canvas} className="network-canvas" aria-hidden="true" />
          {layers.map(([label, steps]) => (
            <section className="network-layer" key={label} aria-label={label}>
              <h3>{label}</h3>
              <div className="network-layer-stages">
                {steps.map(([step, nodeLabel]) => {
                  const isLive = live(step);
                  const state = last[step]?.state || "waiting";
                  return (
                    <button
                      key={step}
                      type="button"
                      aria-label={`${step}, ${networkStatus[state] || state}`}
                      aria-pressed={selected === step}
                      onClick={() => onSelect(step)}
                      className={`network-stage network-${state}${isLive ? " network-live" : ""}`}
                    >
                      <span
                        className="network-neuron"
                        data-network-step={step}
                        aria-hidden="true"
                      />
                      <span className="network-stage-label">{nodeLabel}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
      <div className="network-legend">
        {statusMarks.map(([state, label]) => (
          <span className={`network-${state}`} key={state}>
            <i />
            {label}
          </span>
        ))}
      </div>
    </>
  );
}
