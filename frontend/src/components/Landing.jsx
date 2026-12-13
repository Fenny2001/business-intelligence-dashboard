import { useEffect, useRef, useState } from "react";

/* Scroll-reveal: adds .in when the element enters the viewport. */
export function Reveal({ children, className = "", delay = 0, as: Tag = "div" }) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          obs.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <Tag
      ref={ref}
      className={`reveal ${inView ? "in" : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}

/* Animated counter that counts up once visible. */
function Counter({ to, prefix = "", suffix = "", decimals = 0 }) {
  const ref = useRef(null);
  const [value, setValue] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        obs.disconnect();
        const start = performance.now();
        const tick = (now) => {
          const t = Math.min(1, (now - start) / 1600);
          const eased = 1 - Math.pow(1 - t, 3);
          setValue(to * eased);
          if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.4 }
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to]);
  return (
    <span ref={ref}>
      {prefix}
      {value.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </span>
  );
}

const BARS = [34, 42, 38, 55, 48, 63, 58, 74, 66, 82, 76, 92];

function HeroPreview() {
  return (
    <div className="preview" aria-hidden="true">
      <div className="preview-bar">
        <span className="dot" />
        <span className="dot" />
        <span className="dot" />
        <span className="preview-url">businessiq · analyst desk</span>
        <span className="preview-live">● live</span>
      </div>
      <div className="preview-body">
        <div className="preview-kpis">
          <div>
            <small>Revenue · 2025</small>
            <strong>
              <Counter to={608973} prefix="$" />
            </strong>
          </div>
          <div>
            <small>Profit margin</small>
            <strong>
              <Counter to={26.8} suffix="%" decimals={1} />
            </strong>
          </div>
          <div>
            <small>Orders</small>
            <strong>
              <Counter to={530} />
            </strong>
          </div>
        </div>

        <svg className="preview-line" viewBox="0 0 560 170" preserveAspectRatio="none">
          <defs>
            <linearGradient id="heroFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[40, 80, 120].map((y) => (
            <line key={y} x1="0" x2="560" y1={y} y2={y} className="grid-line" />
          ))}
          <path
            className="area-path"
            d="M0,140 C60,128 90,96 140,104 C190,112 220,72 280,80 C340,88 370,44 430,52 C480,58 520,26 560,18 L560,170 L0,170 Z"
            fill="url(#heroFill)"
          />
          <path
            className="draw-path"
            d="M0,140 C60,128 90,96 140,104 C190,112 220,72 280,80 C340,88 370,44 430,52 C480,58 520,26 560,18"
            fill="none"
            stroke="#f5a623"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle className="pulse-dot" cx="430" cy="52" r="5" fill="#f5a623" />
          <circle className="pulse-ring" cx="430" cy="52" r="5" fill="none" stroke="#f5a623" />
        </svg>

        <div className="preview-bars">
          {BARS.map((h, i) => (
            <span key={i} style={{ "--h": `${h}%`, animationDelay: `${i * 90}ms` }} />
          ))}
        </div>

        <div className="preview-ask">
          <p className="preview-q">“Which region is most profitable?”</p>
          <p className="preview-a">
            <em>South</em> — $45,465 profit at 28.0% margin. West trails at 26.1%; test one
            change there first.
            <span className="preview-tools">tools: region_breakdown · kpis</span>
          </p>
        </div>
      </div>
    </div>
  );
}

const FEATURES = [
  {
    n: "01",
    title: "Ask in plain English",
    body: "“Where are we losing money?” “What should I focus on this month?” The AI Analyst plans which data tools to call, runs them against your sales data, and answers in seconds — no SQL, no spreadsheet, no waiting on a report.",
  },
  {
    n: "02",
    title: "Early warnings, not month-end surprises",
    body: "Anomaly detection flags unusual months and margin outliers as they happen, so a revenue dip gets investigated this week — not discovered at quarter-end.",
  },
  {
    n: "03",
    title: "A forecast you can plan around",
    body: "Next-month revenue forecast from your trend, clearly labelled directional, so stock and staffing decisions start from a number instead of a hunch.",
  },
  {
    n: "04",
    title: "Grounded numbers, honest suggestions",
    body: "Every figure in an answer comes from a tool result you can expand and inspect. Recommendations are labelled suggestions — the agent shows its work instead of inventing numbers.",
  },
];

const QUESTIONS = [
  {
    q: "Which region is most profitable?",
    a: "South, with $45,465 profit on $162,426 revenue (28.0% margin). Suggestion: compare West (26.1%) against South and test one change — pricing, mix, or promotion — there first.",
  },
  {
    q: "Any warning signs in sales?",
    a: "January and October ran well below the monthly average, and Electronics margin is a low outlier at 25.3%. Suggestion: check stock, pricing, and large-customer activity in those months.",
  },
  {
    q: "Forecast next month — how do I prepare?",
    a: "About $48,722 expected vs $42,535 last month (basic trend model, directional). Suggestion: staff and stock for the uptick, but keep a buffer — it's an estimate, not a promise.",
  },
];

export default function Landing({ go, user }) {
  return (
    <div className="landing">
      <div className="glow glow-a" aria-hidden="true" />
      <div className="glow glow-b" aria-hidden="true" />

      <nav className="nav">
        <a className="wordmark" href="#/" onClick={(e) => { e.preventDefault(); go("landing"); }}>
          Business<em>IQ</em>
          <small>AI Business Intelligence</small>
        </a>
        <div className="nav-links">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#questions">Sample questions</a>
          <a href="#stack">Stack</a>
        </div>
        <div className="nav-cta">
          {user ? (
            <button className="btn btn-amber" onClick={() => go("app")}>
              Open dashboard →
            </button>
          ) : (
            <>
              <button className="btn btn-ghost" onClick={() => go("login")}>
                Log in
              </button>
              <button className="btn btn-amber" onClick={() => go("signup")}>
                Get started
              </button>
            </>
          )}
        </div>
      </nav>

      <header className="hero">
        <div className="hero-copy">
          <p className="kicker reveal in">
            <span className="kicker-line" /> For owners who are their own analyst
          </p>
          <h1>
            Your sales data,
            <br />
            <em>answered</em> like an
            <br />
            analyst would.
          </h1>
          <p className="lede">
            Small and mid-size businesses collect sales data they never get answers from —
            a full-time analyst is out of reach, so decisions wait days for reports or get
            made on gut feeling. BusinessIQ puts a tool-calling AI Analyst on your numbers:
            ask in plain English, get grounded answers, early warnings, and a forecast.
          </p>
          <div className="hero-cta">
            <button className="btn btn-amber btn-lg" onClick={() => go(user ? "app" : "signup")}>
              {user ? "Open your dashboard" : "Start free — see the demo"}
            </button>
            <button className="btn btn-outline btn-lg" onClick={() => go("login")}>
              Try the demo account
            </button>
          </div>
          <p className="hero-note">
            Demo runs on synthetic sample data · No card, no install · Built by Mihir
            Sanjeevan Peddi
          </p>
          <div className="hero-stats">
            <div>
              <strong>
                <Counter to={530} />
              </strong>
              <span>sample orders analysed</span>
            </div>
            <div>
              <strong>
                <Counter to={7} />
              </strong>
              <span>agent data tools</span>
            </div>
            <div>
              <strong>
                <Counter to={3} suffix=" sec" />
              </strong>
              <span>typical answer, not 3 days</span>
            </div>
          </div>
        </div>
        <Reveal className="hero-visual" delay={150}>
          <HeroPreview />
        </Reveal>
      </header>

      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          {[0, 1].map((copy) => (
            <span key={copy}>
              Plain-English answers ✦ Anomaly early-warning ✦ Next-month forecast ✦
              Grounded numbers ✦ Region &amp; category breakdowns ✦ Top products ✦&nbsp;
            </span>
          ))}
        </div>
      </div>

      <section id="features" className="section">
        <Reveal>
          <p className="section-label">№ 01 — What it does</p>
          <h2>
            Four jobs of an analyst,
            <br />
            <em>without hiring one.</em>
          </h2>
        </Reveal>
        <div className="feature-grid">
          {FEATURES.map((f, i) => (
            <Reveal key={f.n} delay={i * 110} className="feature-card">
              <span className="feature-n">{f.n}</span>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section id="how" className="section section-split">
        <Reveal>
          <p className="section-label">№ 02 — How it works</p>
          <h2>
            Question in.
            <br />
            <em>Evidence out.</em>
          </h2>
          <p className="section-lede">
            The agent never guesses a number. It plans tool calls, executes them against
            Postgres, and only then writes the answer — with the steps visible.
          </p>
        </Reveal>
        <ol className="steps">
          {[
            ["Ask", "Type a business question the way you'd ask a person."],
            ["Agent queries", "It calls tools — KPIs, region/category breakdowns, top products, forecast, anomaly scan — over the live database."],
            ["You decide", "A grounded answer plus one suggested next action. Expand the steps to audit every figure."],
          ].map(([title, body], i) => (
            <Reveal as="li" key={title} delay={i * 120}>
              <span className="step-n">{i + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </section>

      <section id="questions" className="section">
        <Reveal>
          <p className="section-label">№ 03 — Sample questions</p>
          <h2>
            Things owners
            <br />
            <em>actually ask.</em>
          </h2>
        </Reveal>
        <div className="qa-grid">
          {QUESTIONS.map((item, i) => (
            <Reveal key={item.q} delay={i * 110} className="qa-card">
              <p className="qa-q">“{item.q}”</p>
              <p className="qa-a">{item.a}</p>
              <span className="qa-tag">sample-data answer</span>
            </Reveal>
          ))}
        </div>
      </section>

      <section id="stack" className="section section-split">
        <Reveal>
          <p className="section-label">№ 04 — Under the hood</p>
          <h2>
            A real stack,
            <br />
            <em>honestly labelled.</em>
          </h2>
          <p className="section-lede">
            Portfolio project by <strong>Mihir Sanjeevan Peddi</strong> (UMass Boston MSIS —
            database management, business intelligence, machine learning). Every figure in
            the demo is synthetic sample data; it represents no real company.
          </p>
          <button className="btn btn-amber btn-lg" onClick={() => go(user ? "app" : "signup")}>
            {user ? "Open your dashboard" : "Create a free account"}
          </button>
        </Reveal>
        <Reveal delay={120}>
          <ul className="stack-list">
            <li><span>Frontend</span> React + Vite on Netlify</li>
            <li><span>API</span> Node / Express on Render, scrypt + signed-token auth</li>
            <li><span>Database</span> Neon Postgres, auto-seeded sample sales</li>
            <li><span>AI agent</span> Tool-calling analyst — optional LLM, deterministic fallback</li>
            <li><span>Pricing</span> Free demo. This is a portfolio product, not a paid SaaS — yet.</li>
          </ul>
        </Reveal>
      </section>

      <footer className="footer">
        <span className="wordmark small">
          Business<em>IQ</em>
        </span>
        <p>
          Built by Mihir Sanjeevan Peddi ·{" "}
          <a href="https://github.com/Fenny2001/business-intelligence-dashboard" target="_blank" rel="noreferrer">
            GitHub
          </a>{" "}
          · Sample/demo data only · Agent suggestions are informational, not financial advice.
        </p>
      </footer>
    </div>
  );
}
