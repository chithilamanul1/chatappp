"use client";

import React, { useState } from "react";
import type { SessionStage, UserProfile } from "./types";

interface LoginViewProps {
  onAuthenticated: (data: {
    stage: SessionStage;
    csrfToken: string;
    profile: UserProfile;
  }) => void;
}

export default function LoginView({ onAuthenticated }: LoginViewProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Access denied");
        setPassword("");
        return;
      }

      setUsername("");
      setPassword("");
      onAuthenticated({
        stage: data.stage as SessionStage,
        csrfToken: String(data.csrfToken || ""),
        profile: data.profile as UserProfile,
      });
    } catch {
      setError("Connection error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex h-[100dvh] items-center justify-center bg-[#0d0d0f] p-4 text-gray-100">
      <form
        onSubmit={handleSubmit}
        autoComplete="off"
        className="w-full max-w-sm rounded-3xl bg-[#151518] p-8 shadow-[0_10px_40px_rgba(0,0,0,0.5)] border border-gray-800/50 relative overflow-hidden"
      >
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-600 to-indigo-500" />
        <h2 className="mb-8 text-center text-2xl font-semibold text-white tracking-wide">
          Secure Access
        </h2>
        <input
          type="text"
          name="library_id"
          autoComplete="off"
          placeholder="Library ID"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="mb-4 w-full rounded-2xl bg-[#0d0d0f] p-4 text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-purple-500 border border-gray-800 shadow-inner transition"
          required
          maxLength={64}
        />
        <input
          type="password"
          name="passcode"
          autoComplete="new-password"
          placeholder="Passcode"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-4 w-full rounded-2xl bg-[#0d0d0f] p-4 text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-purple-500 border border-gray-800 shadow-inner transition"
          required
          maxLength={256}
        />
        {error && (
          <p className="mb-4 text-center text-xs text-red-400" role="alert">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 p-4 font-semibold text-white transition hover:opacity-90 disabled:opacity-60 shadow-[0_4px_20px_rgba(147,51,234,0.3)] transform active:scale-95"
        >
          {submitting ? "Connecting..." : "Connect"}
        </button>
      </form>
    </div>
  );
}
