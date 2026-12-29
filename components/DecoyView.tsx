"use client";

import React, { useState } from "react";
import type { SessionStage, UserProfile } from "./types";

interface DecoyViewProps {
  csrfToken: string;
  onUnlock: (data: {
    stage: SessionStage;
    csrfToken: string;
    profile: UserProfile;
  }) => void;
  onSignOut: () => void;
}

export default function DecoyView({ csrfToken, onUnlock, onSignOut }: DecoyViewProps) {
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = search.trim();
    if (!query) return;

    try {
      const res = await fetch("/api/auth/decoy-unlock", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        credentials: "same-origin",
        body: JSON.stringify({ code: query }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.unlocked && data.stage === "chat") {
          setSearch("");
          onUnlock({
            stage: "chat",
            csrfToken: String(data.csrfToken || csrfToken),
            profile: data.profile as UserProfile,
          });
          return;
        }
      }
      setNotice("No matching e-books found for your query.");
    } catch {
      setNotice("Library search is temporarily unavailable.");
    }
  };

  return (
    <div className="flex h-[100dvh] flex-col bg-slate-100 overflow-hidden text-gray-900 font-sans">
      <header className="bg-white p-4 sm:p-5 flex justify-between items-center shadow-sm z-20 border-b border-gray-200">
        <h1 className="text-xl font-bold text-slate-800">📚 Global University PDF Library</h1>
        <button
          type="button"
          onClick={onSignOut}
          className="text-sm font-medium text-blue-600 hover:text-blue-700"
        >
          Sign Out
        </button>
      </header>
      <div className="flex-1 p-6 overflow-y-auto">
        <form onSubmit={handleSearch} className="max-w-md mx-auto relative">
          <input
            type="text"
            placeholder="Search by ISBN or Book Title..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              if (notice) setNotice(null);
            }}
            className="w-full bg-white border border-gray-300 rounded-2xl px-5 py-3 pr-12 shadow-sm focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            aria-label="Search library"
            className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
          >
            🔍
          </button>
        </form>
        {notice && (
          <p className="max-w-md mx-auto mt-3 text-center text-xs text-slate-500">{notice}</p>
        )}
        <h2 className="max-w-md mx-auto mt-8 font-semibold text-gray-500 text-sm uppercase tracking-wider mb-4">
          Recommended Reading
        </h2>
        <div className="grid grid-cols-2 gap-4 max-w-md mx-auto">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center"
            >
              <div className="w-full aspect-[3/4] bg-slate-200 rounded-xl mb-3 flex items-center justify-center text-slate-400 text-xs text-center px-2">
                Preview Unavailable
              </div>
              <div className="h-3 w-3/4 bg-slate-200 rounded-full mb-2" />
              <div className="h-3 w-1/2 bg-slate-200 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
