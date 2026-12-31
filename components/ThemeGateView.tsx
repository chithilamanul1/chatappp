"use client";

import React, { useRef, useState } from "react";

interface ThemeGateViewProps {
  csrfToken: string;
}

const THEME_COLORS = [
  { name: "Red", color: "bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.3)]" },
  { name: "Blue", color: "bg-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.3)]" },
  { name: "Green", color: "bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.3)]" },
  { name: "Purple", color: "bg-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.3)]" },
  { name: "Yellow", color: "bg-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.3)]" },
  { name: "Dark", color: "bg-gray-800 shadow-lg" },
];

export default function ThemeGateView({ csrfToken }: ThemeGateViewProps) {
  const activeColorRef = useRef<string | null>(null);
  const startPromiseRef = useRef<Promise<unknown> | null>(null);
  const [busy, setBusy] = useState(false);

  const handlePointerDown = (colorName: string) => {
    if (busy) return;
    activeColorRef.current = colorName;
    // Record press start time on the server so hold duration cannot be forged client-side
    startPromiseRef.current = fetch("/api/auth/verify-stage", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      credentials: "same-origin",
      body: JSON.stringify({ action: "start" }),
    }).catch(() => {});
  };

  const handlePointerUp = async (colorName: string) => {
    if (busy || activeColorRef.current !== colorName) return;
    activeColorRef.current = null;
    setBusy(true);
    try {
      if (startPromiseRef.current) {
        await startPromiseRef.current;
        startPromiseRef.current = null;
      }
      const res = await fetch("/api/auth/verify-stage", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        credentials: "same-origin",
        body: JSON.stringify({ color: colorName }),
      });
      if (!res.ok) return;
      window.location.replace("/");
    } finally {
      setBusy(false);
    }
  };

  const handlePointerCancel = () => {
    activeColorRef.current = null;
    startPromiseRef.current = null;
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
            onPointerDown={() => handlePointerDown(c.name)}
            onPointerUp={() => void handlePointerUp(c.name)}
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
