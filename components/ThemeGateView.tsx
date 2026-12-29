"use client";

import React, { useRef, useState } from "react";
import type { SessionStage, UserProfile } from "./types";

interface ThemeGateViewProps {
  csrfToken: string;
  onStageChange: (data: {
    stage: SessionStage;
    csrfToken: string;
    profile: UserProfile;
  }) => void;
}

const THEME_COLORS = [
  { name: "Red", color: "bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.3)]" },
  { name: "Blue", color: "bg-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.3)]" },
  { name: "Green", color: "bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.3)]" },
  { name: "Purple", color: "bg-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.3)]" },
  { name: "Yellow", color: "bg-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.3)]" },
  { name: "Dark", color: "bg-gray-800 shadow-lg" },
];

export default function ThemeGateView({ csrfToken, onStageChange }: ThemeGateViewProps) {
  const pressStartRef = useRef<{ color: string; at: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const submitChoice = async (color: string, holdMs: number) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/auth/verify-stage", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        credentials: "same-origin",
        body: JSON.stringify({ color, holdMs: Math.round(holdMs) }),
      });
      if (!res.ok) return;
      const data = await res.json();
      onStageChange({
        stage: data.stage as SessionStage,
        csrfToken: String(data.csrfToken || csrfToken),
        profile: data.profile as UserProfile,
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePointerDown = (colorName: string, e: React.PointerEvent<HTMLButtonElement>) => {
    pressStartRef.current = { color: colorName, at: e.timeStamp };
  };

  const handlePointerUp = (colorName: string, e: React.PointerEvent<HTMLButtonElement>) => {
    const start = pressStartRef.current;
    pressStartRef.current = null;
    if (!start || start.color !== colorName) return;
    const holdMs = e.timeStamp - start.at;
    void submitChoice(colorName, holdMs);
  };

  const handlePointerCancel = () => {
    pressStartRef.current = null;
  };

  return (
    <div className="flex h-[100dvh] flex-col items-center justify-center bg-[#0d0d0f] p-6 text-white font-sans select-none">
      <h2 className="text-xl sm:text-2xl font-semibold mb-12 tracking-wide text-gray-200">
        Select Library Theme
      </h2>
      <div className="grid grid-cols-2 gap-8 w-full max-w-xs">
        {THEME_COLORS.map((c) => (
          <button
            key={c.name}
            type="button"
            disabled={busy}
            onPointerDown={(e) => handlePointerDown(c.name, e)}
            onPointerUp={(e) => handlePointerUp(c.name, e)}
            onPointerLeave={handlePointerCancel}
            onPointerCancel={handlePointerCancel}
            aria-label={c.name}
            className={`w-full aspect-square rounded-3xl ${c.color} transition-transform transform active:scale-95 border-2 border-gray-800/50 hover:border-gray-600 disabled:opacity-60`}
            style={{ touchAction: "none" }}
          />
        ))}
      </div>
    </div>
  );
}
