"use client";

import dynamic from "next/dynamic";
import React, { useEffect, useState } from "react";
import LoginView from "./LoginView";
import SecurityGuard from "./SecurityGuard";
import type { SessionStage, UserProfile } from "./types";

// Dynamically load protected views so unauthenticated visitors never download chat code upfront
const ThemeGateView = dynamic(() => import("./ThemeGateView"), { ssr: false });
const DecoyView = dynamic(() => import("./DecoyView"), { ssr: false });
const LockView = dynamic(() => import("./LockView"), { ssr: false });
const ChatView = dynamic(() => import("./ChatView"), { ssr: false });

export default function AppShell() {
  const [loading, setLoading] = useState(true);
  const [stage, setStage] = useState<SessionStage | null>(null);
  const [csrfToken, setCsrfToken] = useState("");
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { credentials: "same-origin" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.authenticated && data.stage && data.profile) {
          setStage(data.stage as SessionStage);
          setCsrfToken(String(data.csrfToken || ""));
          setProfile(data.profile as UserProfile);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleStateUpdate = (data: {
    stage: SessionStage;
    csrfToken: string;
    profile: UserProfile;
  }) => {
    setStage(data.stage);
    setCsrfToken(data.csrfToken);
    setProfile(data.profile);
  };

  const handleClear = () => {
    setStage(null);
    setCsrfToken("");
    setProfile(null);
  };

  const handleDecoySignOut = async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "X-CSRF-Token": csrfToken },
      credentials: "same-origin",
    }).catch(() => {});
    handleClear();
  };

  const handleTamperDetected = async (reason?: string) => {
    if (stage === "chat" && csrfToken) {
      try {
        await fetch("/api/auth/lock", {
          method: "POST",
          headers: { "X-CSRF-Token": csrfToken },
          credentials: "same-origin",
        });
      } catch {}
      setStage("decoy");
    }
  };

  const renderContent = () => {
    if (loading) {
      return (
        <div className="flex h-[100dvh] items-center justify-center bg-[#0d0d0f] text-gray-500 text-sm">
          Loading...
        </div>
      );
    }

    if (!stage || !profile) {
      return <LoginView onAuthenticated={handleStateUpdate} />;
    }

    if (stage === "2fa") {
      return <ThemeGateView csrfToken={csrfToken} onStageChange={handleStateUpdate} />;
    }

    if (stage === "decoy") {
      return (
        <DecoyView
          csrfToken={csrfToken}
          onUnlock={handleStateUpdate}
          onSignOut={() => void handleDecoySignOut()}
        />
      );
    }

    if (stage === "locked") {
      return <LockView csrfToken={csrfToken} onUnlock={handleStateUpdate} />;
    }

    return (
      <ChatView
        csrfToken={csrfToken}
        profile={profile}
        onLocked={() => setStage("locked")}
        onLoggedOut={handleClear}
      />
    );
  };

  return (
    <>
      <SecurityGuard onTamperDetected={handleTamperDetected} />
      {renderContent()}
    </>
  );
}
