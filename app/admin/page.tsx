"use client";

import React, { useEffect, useState } from "react";

interface UserItem {
  id: string;
  partnerId: string;
  room: string;
  displayName?: string;
  partnerInitials?: string;
  isDisguised?: boolean;
  lockOnHide?: boolean;
  requiresThemeGate?: boolean;
  canSeePartnerMeta?: boolean;
  isAdmin?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

interface RoomItem {
  id: string;
  name: string;
  description?: string;
  members: string[];
  createdAt: string;
}

export default function AdminPage() {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminUser, setAdminUser] = useState("");
  const [csrfToken, setCsrfToken] = useState("");

  // Login form state
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  // Data
  const [users, setUsers] = useState<UserItem[]>([]);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [activeTab, setActiveTab] = useState<"pair" | "users" | "rooms">("pair");
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Quick Pair form
  const [pairRoomId, setPairRoomId] = useState("");
  const [pairRoomName, setPairRoomName] = useState("");
  const [u1Username, setU1Username] = useState("");
  const [u1Password, setU1Password] = useState("");
  const [u1DisplayName, setU1DisplayName] = useState("");
  const [u1Disguise, setU1Disguise] = useState(true);

  const [u2Username, setU2Username] = useState("");
  const [u2Password, setU2Password] = useState("");
  const [u2DisplayName, setU2DisplayName] = useState("");
  const [u2Disguise, setU2Disguise] = useState(false);

  const [pairResult, setPairResult] = useState<{
    room: { id: string; name: string };
    credentials: { username: string; password: string; partner: string; room: string }[];
  } | null>(null);
  const [pairSubmitting, setPairSubmitting] = useState(false);

  // Single User Form
  const [showUserModal, setShowUserModal] = useState(false);
  const [newUserId, setNewUserId] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserPartner, setNewUserPartner] = useState("");
  const [newUserRoom, setNewUserRoom] = useState("room1");
  const [newUserDisplayName, setNewUserDisplayName] = useState("");
  const [newUserDisguise, setNewUserDisguise] = useState(false);
  const [newUserThemeGate, setNewUserThemeGate] = useState(false);
  const [newUserSubmitting, setNewUserSubmitting] = useState(false);

  // New Room Form
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [newRoomId, setNewRoomId] = useState("");
  const [newRoomName, setNewRoomName] = useState("");
  const [newRoomDesc, setNewRoomDesc] = useState("");
  const [newRoomSubmitting, setNewRoomSubmitting] = useState(false);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const checkSession = async () => {
    try {
      const res = await fetch("/api/admin/session", { credentials: "same-origin" });
      const data = await res.json();
      if (data.authenticated) {
        setAuthenticated(true);
        setAdminUser(data.username || "admin");
        setCsrfToken(data.csrfToken || "");
        loadData();
      } else {
        setAuthenticated(false);
      }
    } catch {
      setAuthenticated(false);
    } finally {
      setLoading(false);
    }
  };

  const loadData = async () => {
    try {
      const res = await fetch("/api/admin/users", { credentials: "same-origin" });
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
        setRooms(data.rooms || []);
      }
    } catch {}
  };

  useEffect(() => {
    checkSession();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ username: loginUsername, password: loginPassword }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setAuthenticated(true);
        setAdminUser(data.username);
        setCsrfToken(data.csrfToken || "");
        loadData();
      } else {
        setLoginError(data.error || "Login failed");
      }
    } catch {
      setLoginError("Network error. Try again.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST", credentials: "same-origin" });
    setAuthenticated(false);
    setAdminUser("");
  };

  const handleCreatePair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pairRoomId || !u1Username || !u1Password || !u2Username || !u2Password) {
      showToast("Please fill all required fields", "error");
      return;
    }
    setPairSubmitting(true);
    try {
      const res = await fetch("/api/admin/pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          room: { id: pairRoomId, name: pairRoomName || pairRoomId },
          user1: { id: u1Username, password: u1Password, displayName: u1DisplayName, disguise: u1Disguise },
          user2: { id: u2Username, password: u2Password, displayName: u2DisplayName, disguise: u2Disguise },
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPairResult(data);
        showToast("Couple/Pair accounts created successfully!");
        loadData();
      } else {
        showToast(data.error || "Failed to create pair", "error");
      }
    } catch {
      showToast("Failed to connect to server", "error");
    } finally {
      setPairSubmitting(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserId || !newUserPassword) {
      showToast("Username and password are required", "error");
      return;
    }
    setNewUserSubmitting(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          id: newUserId,
          password: newUserPassword,
          partnerId: newUserPartner || newUserId,
          room: newUserRoom || "room1",
          displayName: newUserDisplayName || newUserId,
          isDisguised: newUserDisguise,
          requiresThemeGate: newUserThemeGate,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`User '${newUserId}' saved successfully!`);
        setShowUserModal(false);
        setNewUserId("");
        setNewUserPassword("");
        setNewUserPartner("");
        setNewUserDisplayName("");
        loadData();
      } else {
        showToast(data.error || "Failed to save user", "error");
      }
    } catch {
      showToast("Error saving user", "error");
    } finally {
      setNewUserSubmitting(false);
    }
  };

  const handleDeleteUser = async (id: string) => {
    if (!confirm(`Are you sure you want to permanently delete user '${id}'?`)) return;
    try {
      const res = await fetch("/api/admin/users", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        showToast(`User '${id}' deleted.`);
        loadData();
      } else {
        showToast("Failed to delete user", "error");
      }
    } catch {
      showToast("Error connecting to server", "error");
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomId) {
      showToast("Room ID is required", "error");
      return;
    }
    setNewRoomSubmitting(true);
    try {
      const res = await fetch("/api/admin/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ id: newRoomId, name: newRoomName || newRoomId, description: newRoomDesc }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`Room '${newRoomId}' created!`);
        setShowRoomModal(false);
        setNewRoomId("");
        setNewRoomName("");
        setNewRoomDesc("");
        loadData();
      } else {
        showToast(data.error || "Failed to create room", "error");
      }
    } catch {
      showToast("Error creating room", "error");
    } finally {
      setNewRoomSubmitting(false);
    }
  };

  const handleDeleteRoom = async (id: string) => {
    if (!confirm(`Delete room '${id}'? This will not delete the users, but will remove the room.`)) return;
    try {
      const res = await fetch("/api/admin/rooms", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        showToast(`Room '${id}' deleted.`);
        loadData();
      }
    } catch {
      showToast("Error deleting room", "error");
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0a0a0c] text-gray-400">
        <div className="flex items-center space-x-3">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-purple-500 border-t-transparent" />
          <span>Loading Admin Console...</span>
        </div>
      </div>
    );
  }

  // Admin Login Screen
  if (!authenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070709] p-4 text-white">
        <div className="w-full max-w-md rounded-2xl border border-purple-500/20 bg-[#111116]/90 p-8 shadow-2xl backdrop-blur-xl">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 shadow-lg shadow-purple-600/30">
              <svg className="h-7 w-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Admin Console</h1>
            <p className="mt-1 text-sm text-gray-400">Seranex Secure Chatroom Manager</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {loginError && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-center text-sm text-red-400">
                {loginError}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400">Admin Username</label>
              <input
                type="text"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="admin or c"
                required
                className="mt-1 w-full rounded-xl border border-gray-800 bg-[#18181f] px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-purple-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400">Admin Password</label>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="mt-1 w-full rounded-xl border border-gray-800 bg-[#18181f] px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-purple-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loginLoading}
              className="mt-2 w-full rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-purple-600/25 transition hover:brightness-110 disabled:opacity-50"
            >
              {loginLoading ? "Authorizing..." : "Authorize Admin Access"}
            </button>
          </form>

          <div className="mt-6 text-center">
            <a href="/" className="text-xs text-purple-400 hover:underline">
              ← Return to Chat App
            </a>
          </div>
        </div>
      </div>
    );
  }

  // Authenticated Admin Dashboard
  return (
    <div className="min-h-screen bg-[#09090c] text-gray-100">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center space-x-3 rounded-xl border px-4 py-3 text-sm shadow-xl backdrop-blur-md ${
            toast.type === "success"
              ? "border-emerald-500/30 bg-emerald-950/80 text-emerald-300"
              : "border-red-500/30 bg-red-950/80 text-red-300"
          }`}
        >
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Header */}
      <header className="border-b border-gray-800/80 bg-[#101015]/90 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-600/30">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <div>
              <h1 className="text-base font-bold text-white">Seranex Admin Center</h1>
              <p className="text-xs text-gray-400">Authenticated as <span className="font-semibold text-purple-400">{adminUser}</span></p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <a
              href="/"
              className="rounded-lg border border-gray-800 bg-[#16161e] px-3 py-1.5 text-xs text-gray-300 transition hover:bg-gray-800"
            >
              Open Chat App
            </a>
            <button
              onClick={handleLogout}
              className="rounded-lg bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-400 transition hover:bg-red-500/20"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-6 py-8">
        {/* Stats Row */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-gray-800 bg-[#121218] p-5 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wider text-gray-400">Active Users</div>
            <div className="mt-2 text-3xl font-extrabold text-white">{users.length}</div>
            <div className="mt-1 text-xs text-purple-400">Stored in MongoDB</div>
          </div>
          <div className="rounded-2xl border border-gray-800 bg-[#121218] p-5 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wider text-gray-400">Isolated Rooms</div>
            <div className="mt-2 text-3xl font-extrabold text-white">{rooms.length}</div>
            <div className="mt-1 text-xs text-indigo-400">End-to-End Segregated</div>
          </div>
          <div className="rounded-2xl border border-gray-800 bg-[#121218] p-5 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wider text-gray-400">Security Guard</div>
            <div className="mt-2 flex items-center space-x-2 text-xl font-bold text-emerald-400">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Hardened Active</span>
            </div>
            <div className="mt-1 text-xs text-gray-400">Salted Scrypt • Anti-Inspect Trap</div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="mt-8 flex space-x-2 border-b border-gray-800 pb-3">
          <button
            onClick={() => setActiveTab("pair")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "pair"
                ? "bg-purple-600 text-white shadow-md shadow-purple-600/20"
                : "text-gray-400 hover:text-white"
            }`}
          >
            Quick Couple/Pair Creator
          </button>
          <button
            onClick={() => setActiveTab("users")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "users"
                ? "bg-purple-600 text-white shadow-md shadow-purple-600/20"
                : "text-gray-400 hover:text-white"
            }`}
          >
            All Users ({users.length})
          </button>
          <button
            onClick={() => setActiveTab("rooms")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "rooms"
                ? "bg-purple-600 text-white shadow-md shadow-purple-600/20"
                : "text-gray-400 hover:text-white"
            }`}
          >
            Chat Rooms ({rooms.length})
          </button>
        </div>

        {/* TAB 1: Quick Pair Creator */}
        {activeTab === "pair" && (
          <div className="mt-6">
            <div className="rounded-2xl border border-gray-800 bg-[#121218] p-6 shadow-sm">
              <h2 className="text-lg font-bold text-white">Create a Private Chat Room for Two People</h2>
              <p className="mt-1 text-xs text-gray-400">
                This automatically creates two partner accounts linked together in their own separate room with instant scrypt encryption.
              </p>

              <form onSubmit={handleCreatePair} className="mt-6 space-y-6">
                {/* Room Info */}
                <div className="rounded-xl border border-gray-800/80 bg-[#161620] p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-purple-400">1. Room Details</h3>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs text-gray-400">Room ID (Unique, e.g. room_john_mary)</label>
                      <input
                        type="text"
                        value={pairRoomId}
                        onChange={(e) => setPairRoomId(e.target.value)}
                        placeholder="e.g. room_vip_1"
                        required
                        className="mt-1 w-full rounded-lg border border-gray-700 bg-[#0d0d12] px-3 py-2 text-sm text-white focus:border-purple-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-400">Room Display Name</label>
                      <input
                        type="text"
                        value={pairRoomName}
                        onChange={(e) => setPairRoomName(e.target.value)}
                        placeholder="e.g. Private Couple Lounge"
                        className="mt-1 w-full rounded-lg border border-gray-700 bg-[#0d0d12] px-3 py-2 text-sm text-white focus:border-purple-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* User 1 and User 2 */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Person 1 */}
                  <div className="rounded-xl border border-gray-800/80 bg-[#161620] p-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-purple-400">2. Person 1</h3>
                    <div className="mt-3 space-y-3">
                      <div>
                        <label className="block text-xs text-gray-400">Username</label>
                        <input
                          type="text"
                          value={u1Username}
                          onChange={(e) => setU1Username(e.target.value)}
                          placeholder="e.g. david"
                          required
                          className="mt-1 w-full rounded-lg border border-gray-700 bg-[#0d0d12] px-3 py-2 text-sm text-white focus:border-purple-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-400">Password</label>
                        <input
                          type="text"
                          value={u1Password}
                          onChange={(e) => setU1Password(e.target.value)}
                          placeholder="e.g. secret123"
                          required
                          className="mt-1 w-full rounded-lg border border-gray-700 bg-[#0d0d12] px-3 py-2 text-sm text-white focus:border-purple-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-400">Display Name</label>
                        <input
                          type="text"
                          value={u1DisplayName}
                          onChange={(e) => setU1DisplayName(e.target.value)}
                          placeholder="e.g. David M."
                          className="mt-1 w-full rounded-lg border border-gray-700 bg-[#0d0d12] px-3 py-2 text-sm text-white focus:border-purple-500 focus:outline-none"
                        />
                      </div>
                      <label className="flex items-center space-x-2 pt-1 text-xs text-gray-300">
                        <input
                          type="checkbox"
                          checked={u1Disguise}
                          onChange={(e) => setU1Disguise(e.target.checked)}
                          className="rounded border-gray-700 bg-[#0d0d12] text-purple-600"
                        />
                        <span>Disguise as E-Book Library</span>
                      </label>
                    </div>
                  </div>

                  {/* Person 2 */}
                  <div className="rounded-xl border border-gray-800/80 bg-[#161620] p-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-purple-400">3. Person 2 (Partner)</h3>
                    <div className="mt-3 space-y-3">
                      <div>
                        <label className="block text-xs text-gray-400">Username</label>
                        <input
                          type="text"
                          value={u2Username}
                          onChange={(e) => setU2Username(e.target.value)}
                          placeholder="e.g. emma"
                          required
                          className="mt-1 w-full rounded-lg border border-gray-700 bg-[#0d0d12] px-3 py-2 text-sm text-white focus:border-purple-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-400">Password</label>
                        <input
                          type="text"
                          value={u2Password}
                          onChange={(e) => setU2Password(e.target.value)}
                          placeholder="e.g. secret456"
                          required
                          className="mt-1 w-full rounded-lg border border-gray-700 bg-[#0d0d12] px-3 py-2 text-sm text-white focus:border-purple-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-400">Display Name</label>
                        <input
                          type="text"
                          value={u2DisplayName}
                          onChange={(e) => setU2DisplayName(e.target.value)}
                          placeholder="e.g. Emma S."
                          className="mt-1 w-full rounded-lg border border-gray-700 bg-[#0d0d12] px-3 py-2 text-sm text-white focus:border-purple-500 focus:outline-none"
                        />
                      </div>
                      <label className="flex items-center space-x-2 pt-1 text-xs text-gray-300">
                        <input
                          type="checkbox"
                          checked={u2Disguise}
                          onChange={(e) => setU2Disguise(e.target.checked)}
                          className="rounded border-gray-700 bg-[#0d0d12] text-purple-600"
                        />
                        <span>Disguise as E-Book Library</span>
                      </label>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={pairSubmitting}
                  className="rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-purple-600/20 transition hover:brightness-110 disabled:opacity-50"
                >
                  {pairSubmitting ? "Generating Encrypted Accounts..." : "Create & Pair Both Accounts"}
                </button>
              </form>

              {/* Pair Result Card */}
              {pairResult && (
                <div className="mt-8 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-5">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-emerald-400">🎉 Accounts Ready to Distribute</h4>
                    <button
                      onClick={() => {
                        const text = `Chat URL: https://chat.seranex.lk\nRoom: ${pairResult.room.name} (${pairResult.room.id})\n\nUser 1: ${pairResult.credentials[0].username} / ${pairResult.credentials[0].password}\nUser 2: ${pairResult.credentials[1].username} / ${pairResult.credentials[1].password}`;
                        navigator.clipboard.writeText(text);
                        showToast("Credentials copied to clipboard!");
                      }}
                      className="rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/30"
                    >
                      Copy Credentials
                    </button>
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-lg border border-gray-800 bg-[#101014] p-3 text-xs">
                      <div className="font-semibold text-purple-400">User 1 Credentials</div>
                      <div className="mt-1">Username: <span className="font-mono text-white">{pairResult.credentials[0].username}</span></div>
                      <div>Password: <span className="font-mono text-white">{pairResult.credentials[0].password}</span></div>
                      <div>Partner: <span className="text-gray-400">{pairResult.credentials[0].partner}</span></div>
                      <div>Room: <span className="text-gray-400">{pairResult.credentials[0].room}</span></div>
                    </div>
                    <div className="rounded-lg border border-gray-800 bg-[#101014] p-3 text-xs">
                      <div className="font-semibold text-indigo-400">User 2 Credentials</div>
                      <div className="mt-1">Username: <span className="font-mono text-white">{pairResult.credentials[1].username}</span></div>
                      <div>Password: <span className="font-mono text-white">{pairResult.credentials[1].password}</span></div>
                      <div>Partner: <span className="text-gray-400">{pairResult.credentials[1].partner}</span></div>
                      <div>Room: <span className="text-gray-400">{pairResult.credentials[1].room}</span></div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: Users List */}
        {activeTab === "users" && (
          <div className="mt-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">User Accounts</h2>
                <p className="text-xs text-gray-400">Every user has a dedicated partner and room. Passwords are salted scrypt hashes.</p>
              </div>
              <button
                onClick={() => setShowUserModal(true)}
                className="rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-purple-600/20 hover:bg-purple-500"
              >
                + Create Single User
              </button>
            </div>

            <div className="overflow-hidden rounded-2xl border border-gray-800 bg-[#121218]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-gray-800 bg-[#161620] text-gray-400">
                  <tr>
                    <th className="px-4 py-3">Username</th>
                    <th className="px-4 py-3">Display Name</th>
                    <th className="px-4 py-3">Partner</th>
                    <th className="px-4 py-3">Room</th>
                    <th className="px-4 py-3">Disguised</th>
                    <th className="px-4 py-3">ThemeGate</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-[#161620]/40">
                      <td className="px-4 py-3 font-mono font-semibold text-white">
                        {u.id} {u.isAdmin && <span className="ml-1 rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] text-purple-400">ADMIN</span>}
                      </td>
                      <td className="px-4 py-3 text-gray-300">{u.displayName || "—"}</td>
                      <td className="px-4 py-3 font-mono text-purple-400">{u.partnerId}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-md border border-gray-700 bg-[#181822] px-2 py-1 font-mono text-[11px] text-indigo-300">
                          {u.room}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {u.isDisguised ? <span className="text-emerald-400">Yes (Library)</span> : <span className="text-gray-500">No</span>}
                      </td>
                      <td className="px-4 py-3">
                        {u.requiresThemeGate ? <span className="text-purple-400">Purple Hold</span> : <span className="text-gray-500">None</span>}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleDeleteUser(u.id)}
                          className="rounded bg-red-500/10 px-2.5 py-1 text-xs text-red-400 hover:bg-red-500/20"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: Rooms List */}
        {activeTab === "rooms" && (
          <div className="mt-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Chat Rooms</h2>
                <p className="text-xs text-gray-400">Rooms isolate conversation messages, GridFS media, and WebRTC calls.</p>
              </div>
              <button
                onClick={() => setShowRoomModal(true)}
                className="rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-purple-600/20 hover:bg-purple-500"
              >
                + Create Room
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {rooms.map((r) => (
                <div key={r.id} className="rounded-2xl border border-gray-800 bg-[#121218] p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="rounded-lg border border-purple-500/30 bg-purple-950/30 px-2.5 py-1 font-mono text-xs font-semibold text-purple-300">
                      {r.id}
                    </span>
                    <button
                      onClick={() => handleDeleteRoom(r.id)}
                      className="text-xs text-red-400 hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                  <h3 className="mt-3 font-bold text-white">{r.name}</h3>
                  {r.description && <p className="mt-1 text-xs text-gray-400">{r.description}</p>}

                  <div className="mt-4 border-t border-gray-800/80 pt-3">
                    <div className="text-[11px] font-semibold uppercase text-gray-400">Assigned Members:</div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {r.members && r.members.length > 0 ? (
                        r.members.map((m) => (
                          <span key={m} className="rounded-md bg-[#181824] px-2 py-0.5 font-mono text-xs text-gray-300">
                            @{m}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-gray-500">No members yet</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Single User Modal */}
      {showUserModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-gray-800 bg-[#121218] p-6 shadow-2xl">
            <h3 className="text-base font-bold text-white">Create / Update User</h3>
            <form onSubmit={handleCreateUser} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs text-gray-400">Username</label>
                <input
                  type="text"
                  value={newUserId}
                  onChange={(e) => setNewUserId(e.target.value)}
                  placeholder="e.g. john"
                  required
                  className="mt-1 w-full rounded-lg border border-gray-700 bg-[#0d0d12] px-3 py-2 text-sm text-white focus:border-purple-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400">Password</label>
                <input
                  type="password"
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="mt-1 w-full rounded-lg border border-gray-700 bg-[#0d0d12] px-3 py-2 text-sm text-white focus:border-purple-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400">Partner Username</label>
                <input
                  type="text"
                  value={newUserPartner}
                  onChange={(e) => setNewUserPartner(e.target.value)}
                  placeholder="Partner's username"
                  className="mt-1 w-full rounded-lg border border-gray-700 bg-[#0d0d12] px-3 py-2 text-sm text-white focus:border-purple-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400">Room ID</label>
                <input
                  type="text"
                  value={newUserRoom}
                  onChange={(e) => setNewUserRoom(e.target.value)}
                  placeholder="room1"
                  className="mt-1 w-full rounded-lg border border-gray-700 bg-[#0d0d12] px-3 py-2 text-sm text-white focus:border-purple-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400">Display Name</label>
                <input
                  type="text"
                  value={newUserDisplayName}
                  onChange={(e) => setNewUserDisplayName(e.target.value)}
                  placeholder="John"
                  className="mt-1 w-full rounded-lg border border-gray-700 bg-[#0d0d12] px-3 py-2 text-sm text-white focus:border-purple-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1.5 pt-1">
                <label className="flex items-center space-x-2 text-xs text-gray-300">
                  <input
                    type="checkbox"
                    checked={newUserDisguise}
                    onChange={(e) => setNewUserDisguise(e.target.checked)}
                    className="rounded border-gray-700 bg-[#0d0d12] text-purple-600"
                  />
                  <span>Disguise as Library</span>
                </label>
                <label className="flex items-center space-x-2 text-xs text-gray-300">
                  <input
                    type="checkbox"
                    checked={newUserThemeGate}
                    onChange={(e) => setNewUserThemeGate(e.target.checked)}
                    className="rounded border-gray-700 bg-[#0d0d12] text-purple-600"
                  />
                  <span>Require ThemeGate (Purple Hold)</span>
                </label>
              </div>

              <div className="mt-5 flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowUserModal(false)}
                  className="rounded-lg px-4 py-2 text-xs text-gray-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={newUserSubmitting}
                  className="rounded-lg bg-purple-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-purple-600/20 hover:bg-purple-500 disabled:opacity-50"
                >
                  {newUserSubmitting ? "Saving..." : "Save User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Room Modal */}
      {showRoomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-gray-800 bg-[#121218] p-6 shadow-2xl">
            <h3 className="text-base font-bold text-white">Create New Chat Room</h3>
            <form onSubmit={handleCreateRoom} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs text-gray-400">Room ID (e.g. room_secret_4)</label>
                <input
                  type="text"
                  value={newRoomId}
                  onChange={(e) => setNewRoomId(e.target.value)}
                  placeholder="room_unique_id"
                  required
                  className="mt-1 w-full rounded-lg border border-gray-700 bg-[#0d0d12] px-3 py-2 text-sm text-white focus:border-purple-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400">Room Name</label>
                <input
                  type="text"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="Friendly room title"
                  className="mt-1 w-full rounded-lg border border-gray-700 bg-[#0d0d12] px-3 py-2 text-sm text-white focus:border-purple-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400">Description (Optional)</label>
                <input
                  type="text"
                  value={newRoomDesc}
                  onChange={(e) => setNewRoomDesc(e.target.value)}
                  placeholder="Notes about who uses this room"
                  className="mt-1 w-full rounded-lg border border-gray-700 bg-[#0d0d12] px-3 py-2 text-sm text-white focus:border-purple-500 focus:outline-none"
                />
              </div>
              <div className="mt-5 flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRoomModal(false)}
                  className="rounded-lg px-4 py-2 text-xs text-gray-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={newRoomSubmitting}
                  className="rounded-lg bg-purple-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-purple-600/20 hover:bg-purple-500 disabled:opacity-50"
                >
                  {newRoomSubmitting ? "Creating..." : "Create Room"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
