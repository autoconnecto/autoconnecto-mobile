import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { APP_VERSION } from "../config/env";

export function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pushWarn, setPushWarn] = useState("");

  useEffect(() => {
    try {
      const msg = sessionStorage.getItem("ac_push_logout_warn");
      if (msg) {
        setPushWarn(msg);
        sessionStorage.removeItem("ac_push_logout_warn");
      }
    } catch {
      /* ignore */
    }
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(email.trim().toLowerCase(), password, { rememberMe });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="screen center">
      <form className="card login-card" onSubmit={onSubmit}>
        <h1>Autoconnecto</h1>
        <p className="muted">Sign in to your tenant · v{APP_VERSION}</p>

        <label className="field">
          <span>Email</span>
          <input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>

        <label className="field">
          <span>Password</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>

        <label
          className="field"
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            cursor: "pointer",
          }}
        >
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
          />
          <span>Remember me</span>
        </label>

        {error ? <p className="error">{error}</p> : null}
        {pushWarn ? (
          <p className="error" role="status">
            Signed out. Push deregister failed — this phone may still get
            alarms until you sign in again ({pushWarn}).
          </p>
        ) : null}

        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
