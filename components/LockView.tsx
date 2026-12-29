"use client";

import React, { useState } from "react";
import type { SessionStage, UserProfile } from "./types";

interface LockViewProps {
  csrfToken: string;
  onUnlock: (data: {
    stage: SessionStage;
    csrfToken: string;
    profile: UserProfile;
  }) => void;
}

export default function LockView({ csrfToken, onUnlock }: LockViewProps) {
  const [unlockPassword, setUnlockPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/unlock", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        credentials: "same-origin",
        body: JSON.stringify({ password: unlockPassword }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Incorrect password");
        setUnlockPassword("");
        return;
      }

      setUnlockPassword("");
      onUnlock({
        stage: data.stage as SessionStage,
        csrfToken: String(data.csrfToken || csrfToken),
        profile: data.profile as UserProfile,
      });
    } catch {
      setError("Connection error.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[500] bg-[#0d0d0f]/95 flex flex-col items-center justify-center p-4 backdrop-blur-xl">
      <div className="w-full max-w-sm bg-[#151518] border border-gray-800/80 rounded-[2rem] p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-600 to-indigo-500" />
        <div className="w-16 h-16 bg-[#1e1e22] rounded-full flex items-center justify-center text-2xl mb-6 mx-auto border border-gray-800 shadow-inner text-purple-400">
          🔒
        </div>
        <h2 className="text-2xl font-bold text-white mb-2 text-center tracking-wide">
          Session Locked
        </h2>
        <p className="text-gray-400 mb-8 text-center text-sm">
          Verify your identity to resume.
        </p>
        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          <input
            type="password"
            autoComplete="new-password"
            value={unlockPassword}
            onChange={(e) => setUnlockPassword(e.target.value)}
            className="w-full bg-[#0d0d0f] border border-gray-800 rounded-2xl px-5 py-4 text-white focus:outline-none focus:ring-1 focus:ring-purple-500 transition text-center tracking-[0.5em] text-lg shadow-inner"
            placeholder="••••••••"
            required
            maxLength={256}
          />
          {error && (
            <p className="text-center text-xs text-red-400" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:opacity-90 disabled:opacity-60 text-white font-semibold py-4 rounded-2xl transition shadow-[0_4px_15px_rgba(147,51,234,0.3)] mt-2"
          >
            {busy ? "Verifying..." : "Unlock"}
          </button>
        </form>
      </div>
    </div>
  );
}
