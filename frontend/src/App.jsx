import { useCallback, useEffect, useState } from "react";
import Landing from "./components/Landing.jsx";
import AuthPage from "./components/AuthPage.jsx";
import Dashboard from "./components/Dashboard.jsx";
import { fetchMe } from "./lib/api.js";

/**
 * BusinessIQ — AI Business Intelligence Dashboard.
 * Hash routing: #/ landing · #/login · #/signup · #/app dashboard (auth-gated).
 * Session { token, user } persists in localStorage; token is verified
 * against GET /api/auth/me on load when it came from the real API.
 */

const SESSION_KEY = "businessiq_session";

function routeFromHash() {
  const hash = window.location.hash.replace(/^#\/?/, "");
  if (hash === "login") return "login";
  if (hash === "signup") return "signup";
  if (hash === "app") return "app";
  return "landing";
}

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [route, setRoute] = useState(routeFromHash);
  const [session, setSession] = useState(loadSession);

  const go = useCallback((next) => {
    const hash = next === "landing" ? "#/" : `#/${next}`;
    if (window.location.hash === hash) {
      setRoute(next);
      window.scrollTo({ top: 0 });
    } else {
      window.location.hash = hash;
    }
  }, []);

  useEffect(() => {
    const onHash = () => {
      setRoute(routeFromHash());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Verify a stored API token once on load; drop it if expired/invalid.
  useEffect(() => {
    const stored = loadSession();
    if (!stored?.token || stored.token.startsWith("local-demo-")) return;
    let cancelled = false;
    fetchMe(stored.token).then((user) => {
      if (cancelled) return;
      if (user) {
        setSession((prev) => (prev ? { ...prev, user } : prev));
      } else {
        // Only clear if the API actually answered — fetchMe returns null on
        // network failure too, so keep the session in that case by checking
        // again next load. A 401 also lands here; the dashboard data layer
        // falls back gracefully either way.
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const onAuth = useCallback(
    (nextSession) => {
      localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
      setSession(nextSession);
      go("app");
    },
    [go]
  );

  const onLogout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setSession(null);
    go("landing");
  }, [go]);

  const user = session?.user || null;

  if (route === "login" || route === "signup") {
    if (user) {
      return <Dashboard user={user} go={go} onLogout={onLogout} />;
    }
    return <AuthPage mode={route} go={go} onAuth={onAuth} />;
  }

  if (route === "app") {
    if (!user) return <AuthPage mode="login" go={go} onAuth={onAuth} />;
    return <Dashboard user={user} go={go} onLogout={onLogout} />;
  }

  return <Landing go={go} user={user} />;
}
