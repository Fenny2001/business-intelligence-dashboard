import { useState } from "react";
import { login, signup, DEMO_CREDENTIALS } from "../lib/api.js";

export default function AuthPage({ mode, go, onAuth }) {
  const isSignup = mode === "signup";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (isSignup && name.trim().length < 2) return setError("Please enter your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      return setError("Please enter a valid email address.");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    setBusy(true);
    try {
      const session = isSignup
        ? await signup(name, email, password)
        : await login(email, password);
      onAuth(session);
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function demoLogin() {
    setError("");
    setBusy(true);
    try {
      const session = await login(DEMO_CREDENTIALS.email, DEMO_CREDENTIALS.password);
      onAuth(session);
    } catch (err) {
      setError(err.message || "Demo login failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="glow glow-a" aria-hidden="true" />
      <div className="glow glow-b" aria-hidden="true" />

      <aside className="auth-aside">
        <button className="wordmark as-button" onClick={() => go("landing")}>
          Business<em>IQ</em>
          <small>AI Business Intelligence</small>
        </button>
        <div className="auth-aside-copy">
          <p className="kicker">
            <span className="kicker-line" /> The analyst's desk
          </p>
          <h2>
            {isSignup ? (
              <>
                Your first answer
                <br />
                is <em>one question</em> away.
              </>
            ) : (
              <>
                Welcome back to
                <br />
                <em>your numbers.</em>
              </>
            )}
          </h2>
          <p>
            Revenue, profit, regions, warnings, forecast — and an AI Analyst that shows
            its work. Demo data is synthetic; your account is real.
          </p>
          <ul className="auth-points">
            <li>Ask in plain English, get grounded numbers</li>
            <li>Anomaly early-warning + next-month forecast</li>
            <li>Free demo account, no card required</li>
          </ul>
        </div>
        <p className="auth-aside-foot">Built by Mihir Sanjeevan Peddi · Sample data only</p>
      </aside>

      <main className="auth-main">
        <button className="back-link" onClick={() => go("landing")}>
          ← Back to home
        </button>

        <form className="auth-card" onSubmit={submit} noValidate>
          <p className="section-label">{isSignup ? "Create account" : "Log in"}</p>
          <h1>{isSignup ? "Get started free" : "Log in to BusinessIQ"}</h1>
          <p className="auth-sub">
            {isSignup
              ? "Create an account to open your analyst dashboard."
              : "Pick up where you left off — your dashboard is waiting."}
          </p>

          {error ? (
            <p className="auth-error" role="alert">
              {error}
            </p>
          ) : null}

          {isSignup ? (
            <label className="field">
              <span>Your name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mihir Peddi"
                autoComplete="name"
                autoFocus
              />
            </label>
          ) : null}

          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@yourbusiness.com"
              autoComplete="email"
              autoFocus={!isSignup}
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isSignup ? "At least 8 characters" : "Your password"}
              autoComplete={isSignup ? "new-password" : "current-password"}
            />
          </label>

          <button className="btn btn-amber btn-lg btn-block" type="submit" disabled={busy}>
            {busy ? "One moment…" : isSignup ? "Create account →" : "Log in →"}
          </button>

          <div className="auth-divider">
            <span>or</span>
          </div>

          <button
            className="btn btn-outline btn-lg btn-block"
            type="button"
            onClick={demoLogin}
            disabled={busy}
          >
            ⚡ One-click demo account
          </button>
          <p className="demo-note">
            Demo login: <code>{DEMO_CREDENTIALS.email}</code> /{" "}
            <code>{DEMO_CREDENTIALS.password}</code> — a public demo account on sample data.
          </p>

          <p className="auth-switch">
            {isSignup ? (
              <>
                Already have an account?{" "}
                <button type="button" onClick={() => go("login")}>
                  Log in
                </button>
              </>
            ) : (
              <>
                New to BusinessIQ?{" "}
                <button type="button" onClick={() => go("signup")}>
                  Create a free account
                </button>
              </>
            )}
          </p>
        </form>
      </main>
    </div>
  );
}
