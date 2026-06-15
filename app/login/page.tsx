"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!password || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        router.replace("/dashboard");
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Could not sign in.");
        setBusy(false);
      }
    } catch {
      setError("Network error. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="center">
      <div className="login-card">
        <div className="brand">
          GitHub <span className="arrow">&rarr;</span> WhatsApp
        </div>
        <h1 className="title">Sign in</h1>
        <p className="subtitle">Enter the dashboard password to manage recipients.</p>
        <div className="card">
          <input
            type="password"
            value={password}
            placeholder="Password"
            autoFocus
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
          <button
            className="btn-primary"
            style={{ width: "100%", marginTop: 12 }}
            disabled={busy || !password}
            onClick={submit}
          >
            {busy ? "Signing in\u2026" : "Sign in"}
          </button>
          <div className={`notice ${error ? "error" : ""}`}>{error}</div>
        </div>
      </div>
    </div>
  );
}
