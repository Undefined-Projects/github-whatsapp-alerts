"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";

function formatForDisplay(n: string): string {
  // Light grouping for readability; the stored value stays digits-only.
  if (n.length >= 11) {
    return `+${n.slice(0, n.length - 10)} ${n.slice(-10, -7)} ${n.slice(-7, -4)} ${n.slice(-4)}`;
  }
  return `+${n}`;
}

export default function NumbersManager() {
  const router = useRouter();
  const [numbers, setNumbers] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/numbers");
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const data = await res.json();
      setNumbers(data.numbers || []);
    } catch {
      setError("Could not load recipients.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  async function add() {
    if (!input.trim() || busy) return;
    setBusy(true);
    setError("");
    setOk("");
    try {
      const res = await fetch("/api/numbers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ number: input }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setNumbers(data.numbers || []);
        setInput("");
        setOk("Recipient added.");
      } else {
        setError(data.error || "Could not add that number.");
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(num: string) {
    setError("");
    setOk("");
    try {
      const res = await fetch("/api/numbers", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ number: num }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) setNumbers(data.numbers || []);
      else setError(data.error || "Could not remove that number.");
    } catch {
      setError("Network error. Try again.");
    }
  }

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="shell">
      <div className="brand">
        GitHub <span className="arrow">&rarr;</span> WhatsApp
      </div>
      <h1 className="title">Alert recipients</h1>
      <p className="subtitle">
        These numbers receive a WhatsApp message on every activity in the
        organization.
      </p>

      <div className="card">
        <div className="row">
          <input
            type="text"
            value={input}
            placeholder="5216141234567"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
          />
          <button className="btn-primary" disabled={busy || !input.trim()} onClick={add}>
            {busy ? "Adding\u2026" : "Add number"}
          </button>
        </div>
        <div className="hint">Country code + number, digits only. No + or spaces.</div>

        {loading ? (
          <div className="empty">Loading…</div>
        ) : numbers.length === 0 ? (
          <div className="empty">No recipients yet. Add the first number above.</div>
        ) : (
          <ul className="list">
            {numbers.map((n) => (
              <li className="list-item" key={n}>
                <span className="num">{formatForDisplay(n)}</span>
                <button className="remove" onClick={() => remove(n)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className={`notice ${error ? "error" : ok ? "ok" : ""}`}>
          {error || ok}
        </div>
      </div>

      <div className="meta">
        <span className="count">
          {numbers.length} recipient{numbers.length === 1 ? "" : "s"}
        </span>
        <button className="btn-ghost" onClick={logout}>
          Sign out
        </button>
      </div>
    </div>
  );
}
