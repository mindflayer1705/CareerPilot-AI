import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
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

function sampleCurve([a, b, c, d]) {
  const samples = [];
  let distance = 0;
  for (let index = 0; index <= 32; index++) {
    const t = index / 32;
    const u = 1 - t;
    const x =
      a.x * u ** 3 + 3 * b.x * u * u * t + 3 * c.x * u * t * t + d.x * t ** 3;
    const y =
      a.y * u ** 3 + 3 * b.y * u * u * t + 3 * c.y * u * t * t + d.y * t ** 3;
    const previous = samples.at(-1);
    if (previous) distance += Math.hypot(x - previous.x, y - previous.y);
    samples.push({ x, y, distance });
  }
  return samples;
}

function pathPoint(samples, distance) {
  let left = 0;
  let right = samples.length - 1;
  while (right - left > 1) {
    const middle = (left + right) >> 1;
    if (samples[middle].distance <= distance) left = middle;
    else right = middle;
  }
  const a = samples[left];
  const b = samples[right];
  const amount = (distance - a.distance) / (b.distance - a.distance || 1);
  return { x: a.x + amount * (b.x - a.x), y: a.y + amount * (b.y - a.y) };
}

function makeGlow() {
  const texture = document.createElement("canvas");
  texture.width = texture.height = 40;
  const context = texture.getContext("2d");
  const gradient = context.createRadialGradient(20, 20, 0, 20, 20, 20);
  gradient.addColorStop(0, "#d7f6f4");
  gradient.addColorStop(0.15, "#a0dedbd9");
  gradient.addColorStop(0.42, "#87bde14a");
  gradient.addColorStop(1, "#87bde100");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 40, 40);
  return texture;
}

function drawNetwork(background, canvas, field) {
  const base = background.getContext("2d");
  const context = canvas.getContext("2d");
  if (!base || !context) return null;
  const glow = makeGlow();
  let active = new Set();
  let frame = 0;
  let ratio = 1;
  let previous = 0;
  let elapsed = 0;
  let running = true;
  let visible = true;
  let edges = [];

  function layout() {
    const bounds = field.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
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

    ratio = Math.min(window.devicePixelRatio || 1, 2);
    background.width = canvas.width = Math.round(bounds.width * ratio);
    background.height = canvas.height = Math.round(bounds.height * ratio);
    base.setTransform(ratio, 0, 0, ratio, 0, 0);
    for (let column = 0; column < layers.length - 1; column++) {
      layers[column][1].forEach(([from], row) => {
        layers[column + 1][1].forEach(([to], targetRow) => {
          for (const offset of [-14, 0, 14]) {
            const path = curve(
              points.get(from),
              points.get(to),
              offset + (row - targetRow) * 2,
            );
            stroke(
              base,
              path,
              offset ? "#5683ad15" : "#6aa5c62e",
              offset ? 0.55 : 0.75,
            );
          }
        });
      });
    }
    edges = routes.map(([from, to], index) => {
      const path = curve(points.get(from), points.get(to));
      const samples = sampleCurve(path);
      const opacity = edges[index]?.opacity || 0;
      stroke(base, path, "#6998bb52", 0.9);
      return {
        from,
        to,
        path,
        samples,
        opacity,
        length: samples.at(-1).distance,
        phase: (index * 0.371) % 1,
        ambient: index % 6 === 1,
      };
    });
    if (!running || document.hidden || !visible) paint(performance.now());
    else schedule();
  }

  function pulse(edge, position, strength, size) {
    const distance = position * edge.length;
    // Fade at both ends to avoid a visible reset on each loop.
    const envelope = Math.sin(position * Math.PI) ** 1.5;
    for (let part = 0; part < 5; part++) {
      const offset = distance - part * 3;
      if (offset <= 0) continue;
      const point = pathPoint(edge.samples, offset);
      const radius = size * (1 - part * 0.09);
      context.globalAlpha = strength * envelope * (1 - part * 0.19);
      context.drawImage(
        glow,
        point.x - radius,
        point.y - radius,
        radius * 2,
        radius * 2,
      );
    }
  }

  function paint(time) {
    frame = 0;
    const moving = running && visible && !document.hidden;
    const delta = moving ? Math.min(previous ? time - previous : 0, 48) : 0;
    previous = moving ? time : 0;
    elapsed += delta;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);

    edges.forEach((edge) => {
      const target = active.has(edge.from) || active.has(edge.to) ? 1 : 0;
      edge.opacity = moving
        ? edge.opacity + (target - edge.opacity) * (1 - Math.exp(-delta / 420))
        : target;
      if (edge.opacity > 0.008) {
        context.globalAlpha = edge.opacity * 0.64;
        stroke(context, edge.path, "#85c7d4", 1.1);
      }
      if (!moving) return;

      if (edge.ambient && edge.opacity < 0.94) {
        const position = (elapsed / (9500 + edge.length * 17) + edge.phase) % 1;
        pulse(edge, position, 0.115 * (1 - edge.opacity), 7.5);
      }
      if (edge.opacity > 0.008) {
        const position = (elapsed / (3200 + edge.length * 17) + edge.phase) % 1;
        pulse(edge, position, 0.72 * edge.opacity, 8.5);
      }
    });
    context.globalAlpha = 1;
    schedule();
  }

  function schedule() {
    if (!frame && running && visible && !document.hidden)
      frame = requestAnimationFrame(paint);
  }

  function updatePlayback() {
    if (running && visible && !document.hidden) {
      schedule();
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
      paint(performance.now());
    }
  }

  const resize = new ResizeObserver(layout);
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updatePlayback();
  });
  resize.observe(field);
  intersection.observe(field);
  document.addEventListener("visibilitychange", updatePlayback);
  layout();

  return {
    setActivity(steps) {
      active = new Set(steps);
      if (!running) paint(performance.now());
    },
    setMotion(enabled) {
      running = enabled;
      updatePlayback();
    },
    close() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      intersection.disconnect();
      document.removeEventListener("visibilitychange", updatePlayback);
    },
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
  const background = useRef(null);
  const canvas = useRef(null);
  const network = useRef(null);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const moving = !paused && !reducedMotion && !historical;
  useEffect(() => {
    network.current = drawNetwork(
      background.current,
      canvas.current,
      field.current,
    );
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const preferenceChanged = () => setReducedMotion(motion.matches);
    motion.addEventListener("change", preferenceChanged);
    return () => {
      network.current?.close();
      motion.removeEventListener("change", preferenceChanged);
    };
  }, []);
  useEffect(() => network.current?.setMotion(moving), [moving]);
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
    () => network.current?.setActivity(active ? active.split("|") : []),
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
        <div
          className={moving ? "network-field" : "network-field network-still"}
          ref={field}
        >
          <canvas
            ref={background}
            className="network-canvas"
            aria-hidden="true"
          />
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
        <button
          type="button"
          className="network-motion"
          disabled={reducedMotion || historical}
          onClick={() => setPaused(!paused)}
        >
          {paused || reducedMotion ? <Play size={13} /> : <Pause size={13} />}
          {historical
            ? "Viewing past activity"
            : reducedMotion
              ? "Reduced motion on"
              : paused
                ? "Resume animation"
                : "Pause animation"}
        </button>
      </div>
    </>
  );
}
