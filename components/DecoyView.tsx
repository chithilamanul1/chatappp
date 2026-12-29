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
  const [showUnlockModal, setShowUnlockModal] = useState(false);
  const [unlockCode, setUnlockCode] = useState("");
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);

  const handleSecretUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = unlockCode.trim();
    if (!query || unlocking) return;

    setUnlocking(true);
    setUnlockError(null);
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
          setUnlockCode("");
          setShowUnlockModal(false);
          onUnlock({
            stage: "chat",
            csrfToken: String(data.csrfToken || csrfToken),
            profile: data.profile as UserProfile,
          });
          return;
        }
      }
      setUnlockError("Access code is invalid or catalog search failed.");
    } catch {
      setUnlockError("Network error. Please try again.");
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <div className="flex h-[100dvh] w-full flex-col bg-[#111] overflow-hidden text-gray-100 font-sans select-none">
      {/* Top Academic Bar */}
      <header className="bg-[#1c1c21] px-4 py-2.5 flex justify-between items-center shadow-md z-20 border-b border-[#2a2a32]">
        <div className="flex items-center space-x-2">
          <span
            className="text-base font-semibold text-gray-200 cursor-default"
            onDoubleClick={() => setShowUnlockModal(true)}
            title="Digital E-Book Repository"
          >
            📚 Open Library Catalog
          </span>
          <span className="hidden sm:inline-block text-xs bg-emerald-950 text-emerald-400 border border-emerald-800 px-2 py-0.5 rounded-full font-medium">
            Active
          </span>
        </div>

        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={() => setShowUnlockModal(true)}
            className="text-xs text-gray-400 hover:text-gray-200 transition-colors px-2 py-1 rounded bg-[#272731] hover:bg-[#32323e]"
            title="Library Search Access"
          >
            🔍 Search Archive
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="text-xs font-medium text-rose-400 hover:text-rose-300 transition-colors px-2.5 py-1 rounded bg-rose-950/40 border border-rose-900/60"
          >
            Exit Library
          </button>
        </div>
      </header>

      {/* Main Container - Live OpenLibrary Web Frame */}
      <div className="relative flex-1 w-full h-full bg-[#18181c]">
        {!iframeLoaded && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#111] text-gray-400 z-10 space-y-3">
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-medium">Loading Open Library resources...</p>
          </div>
        )}

        <iframe
          src="https://openlibrary.org"
          title="Open Library - Free E-Books"
          className="w-full h-full border-0"
          onLoad={() => setIframeLoaded(true)}
          sandbox="allow-same-origin allow-scripts allow-forms allow-popups"
        />
      </div>

      {/* Secret Unlock Modal */}
      {showUnlockModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[#1c1c24] border border-[#2d2d3a] rounded-2xl p-6 w-full max-w-sm shadow-2xl text-gray-100">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-semibold text-sm text-gray-200">Library Archive Access</h3>
              <button
                type="button"
                onClick={() => {
                  setShowUnlockModal(false);
                  setUnlockError(null);
                }}
                className="text-gray-400 hover:text-gray-200 text-lg leading-none"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSecretUnlock} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">
                  Archival Index Key
                </label>
                <input
                  type="password"
                  placeholder="Enter access code..."
                  value={unlockCode}
                  onChange={(e) => setUnlockCode(e.target.value)}
                  className="w-full bg-[#121217] border border-[#2e2e3d] rounded-xl px-3.5 py-2.5 text-sm text-gray-100 focus:outline-none focus:border-blue-500"
                  autoFocus
                />
              </div>

              {unlockError && (
                <p className="text-xs text-rose-400 bg-rose-950/40 p-2 rounded-lg border border-rose-900/50">
                  {unlockError}
                </p>
              )}

              <div className="flex space-x-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowUnlockModal(false);
                    setUnlockError(null);
                  }}
                  className="flex-1 bg-[#272733] hover:bg-[#313140] text-gray-300 text-xs font-medium py-2.5 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={unlocking}
                  className="flex-1 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold py-2.5 rounded-xl transition-colors disabled:opacity-50"
                >
                  {unlocking ? "Verifying..." : "Connect"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
