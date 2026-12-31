"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { ChatMessage, SignalMessage, UserProfile } from "./types";

interface ServerNotice {
  title: string;
  body: string;
  bridge?: string;
  method?: string;
}

function triggerNativeNotice(notice?: ServerNotice | null) {
  if (!notice?.bridge || !notice?.method) return;
  try {
    const win = window as unknown as Record<string, Record<string, unknown> | undefined>;
    const obj = win[notice.bridge];
    const fn = obj?.[notice.method];
    if (typeof fn === "function") {
      (fn as (t: string, b: string) => void).call(obj, notice.title, notice.body);
    }
  } catch {}
}

interface ChatViewProps {
  csrfToken: string;
  profile: UserProfile;
}

const STICKERS = [
  "https://fonts.gstatic.com/s/e/notoemoji/latest/1f97a/512.gif",
  "https://fonts.gstatic.com/s/e/notoemoji/latest/2764_fe0f/512.gif",
  "https://fonts.gstatic.com/s/e/notoemoji/latest/1f602/512.gif",
  "https://fonts.gstatic.com/s/e/notoemoji/latest/1f62d/512.gif",
  "https://fonts.gstatic.com/s/e/notoemoji/latest/1f92c/512.gif",
  "https://fonts.gstatic.com/s/e/notoemoji/latest/1f618/512.gif",
  "https://fonts.gstatic.com/s/e/notoemoji/latest/1f44d/512.gif",
  "https://fonts.gstatic.com/s/e/notoemoji/latest/1f44e/512.gif",
  "https://fonts.gstatic.com/s/e/notoemoji/latest/2728/512.gif",
  "https://fonts.gstatic.com/s/e/notoemoji/latest/1f525/512.gif",
];

const REACTION_OPTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

const EMOJI_GROUPS: Record<string, string[]> = {
  "Smileys & People": [
    "😀", "😃", "😄", "😁", "😆", "😅", "🤣", "😂", "🙂", "🙃", "😉", "😊", "😇", "🥰", "😍", "🤩", "😘",
    "😗", "☺", "😚", "😙", "🥲", "😋", "😛", "😜", "🤪", "😝", "🤑", "🤗", "🤭", "🤫", "🤔", "🫡", "🤐",
    "🫥", "😐", "😑", "😶", "🫠", "😏", "😒", "🙄", "😬", "🤥", "😌", "😔", "😪", "🤤", "😴", "😷", "🤒",
    "🤕", "🤢", "🤮", "🤧", "🥵", "🥶", "🥴", "😵", "🤯", "🤠", "🥳", "🥸", "😎", "🤓", "🧐", "😕", "😟",
    "🙁", "😮", "😯", "😲", "😳", "🥺", "🥹", "😦", "😧", "😨", "😰", "😥", "😢", "😭", "😱", "😖", "😣",
    "😞", "😓", "😩", "😫", "🥱", "😤", "😡", "😠", "🤬", "😈", "👿",
  ],
  Gestures: [
    "👋", "🤚", "🖐", "✋", "🖖", "👌", "🤌", "🤏", "✌", "🤞", "🫰", "🤟", "🤘", "🤙", "👈", "👉", "👆",
    "👇", "☝", "🫵", "👍", "👎", "✊", "👊", "🤛", "🤜", "👏", "🫶", "🙌", "👐", "🤲", "🤝", "🙏",
  ],
  "Hearts & Symbols": [
    "❤", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "🤎", "💔", "❤️‍🔥", "💕", "💞", "💓", "💗", "💖", "💘",
    "💝", "💟", "✨", "🔥", "🎉", "💯",
  ],
  "Animals & Nature": [
    "🐶", "🐱", "🐭", "🐹", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯", "🦁", "🐮", "🐷", "🐸", "🐵", "🙈", "🙉",
    "🙊", "🐧", "🐦", "🐤", "🐣", "🐥", "🦋", "🐢", "🦄", "🌸", "🌹", "🌙", "⭐",
  ],
  Food: [
    "🍎", "🍐", "🍊", "🍋", "🍌", "🍉", "🍇", "🍓", "🍒", "🍑", "🥭", "🍍", "🥥", "🥑", "🥐", "🍞", "🧀",
    "🍳", "🍔", "🍟", "🍕", "🍰", "🍫", "☕",
  ],
};

// Deterministic bar heights to prevent hydration flicker
const WAVEFORM_BARS = [
  32, 58, 44, 78, 65, 29, 86, 54, 41, 90, 62, 35, 74, 49, 83,
  38, 67, 52, 94, 45, 71, 33, 60, 48, 80, 39, 57, 43, 68, 30,
];

function playLocalBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 660;
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  } catch {
    // Audio blocked by browser autoplay policy
  }
}

function CustomAudioPlayer({ src, isMe }: { src: string; isMe: boolean }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    }
  };

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onMeta = () => {
      if (Number.isFinite(audio.duration)) setDuration(audio.duration);
    };
    const onTime = () => setCurrentTime(audio.currentTime);
    const onEnd = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("ended", onEnd);
    return () => {
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("ended", onEnd);
    };
  }, []);

  const formatTime = (time: number) => {
    if (!time || !Number.isFinite(time)) return "0:00";
    const m = Math.floor(time / 60);
    const s = Math.floor(time % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (audioRef.current && duration > 0) {
      const bounds = e.currentTarget.getBoundingClientRect();
      const percent = Math.max(0, Math.min(1, (e.clientX - bounds.left) / bounds.width));
      audioRef.current.currentTime = percent * duration;
    }
  };

  return (
    <div
      className={`flex items-center gap-3 p-2 rounded-2xl ${
        isMe ? "bg-purple-600/30" : "bg-gray-800/80"
      } w-[240px] sm:w-[280px] my-1 shadow-inner border border-gray-700/30`}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          togglePlay();
        }}
        className={`w-10 h-10 rounded-full ${
          isMe ? "bg-purple-500 hover:bg-purple-400" : "bg-gray-600 hover:bg-gray-500"
        } flex items-center justify-center flex-shrink-0 text-white shadow-md transition`}
      >
        {isPlaying ? (
          <span className="w-3 h-3 bg-white rounded-sm" />
        ) : (
          <span className="ml-1 w-0 h-0 border-t-[6px] border-t-transparent border-l-[10px] border-l-white border-b-[6px] border-b-transparent" />
        )}
      </button>

      <div className="flex-1 flex flex-col justify-center">
        <div
          className="w-full h-6 flex items-center gap-[2px] mb-1 cursor-pointer relative"
          onClick={(e) => {
            e.stopPropagation();
            handleSeek(e);
          }}
        >
          {WAVEFORM_BARS.map((height, i) => (
            <div
              key={i}
              className={`flex-1 rounded-full transition-all ${
                (i / WAVEFORM_BARS.length) * 100 <= progress ? "bg-purple-400" : "bg-gray-500/50"
              }`}
              style={{ height: `${height}%` }}
            />
          ))}
        </div>
        <div className="flex justify-between text-[10px] text-gray-400 font-medium px-1">
          <span>{formatTime(currentTime)}</span>
          <span>{duration > 0 ? formatTime(duration) : "Voice"}</span>
        </div>
      </div>

      <audio ref={audioRef} src={src} className="hidden" preload="metadata" />
    </div>
  );
}

export default function ChatView({ csrfToken, profile }: ChatViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [isPartnerOnline, setIsPartnerOnline] = useState(false);
  const [isPartnerTyping, setIsPartnerTyping] = useState(false);
  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; mins: number; secs: number } | null>(null);
  const [activeMsgId, setActiveMsgId] = useState<string | null>(null);
  const [showInfoForMsg, setShowInfoForMsg] = useState<ChatMessage | null>(null);
  const [isViewOnce, setIsViewOnce] = useState(false);
  const [fullscreenImageUrl, setFullscreenImageUrl] = useState<string | null>(null);
  const [enlargedMedia, setEnlargedMedia] = useState<{ url: string; type: "image" | "video" } | null>(null);
  const [showStickers, setShowStickers] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [toast, setToast] = useState<{ title: string; body: string } | null>(null);

  // Voice recording
  const [isRecording, setIsRecording] = useState(false);
  const [isRecordingPaused, setIsRecordingPaused] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // WebRTC call state
  const [callState, setCallState] = useState<"idle" | "calling" | "ringing" | "connected">("idle");
  const [isVideoCall, setIsVideoCall] = useState(false);
  const [hasLocalVideo, setHasLocalVideo] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const seenMsgIdsRef = useRef<Set<string>>(new Set());
  const initialMessagesLoadedRef = useRef(false);
  const prevOnlineRef = useRef(false);
  const initialPresenceRef = useRef(true);
  const typingRef = useRef(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const showToast = useCallback((title: string, body: string) => {
    setToast({ title, body });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  // Revoke object URL when closing view-once photo
  const closeFullscreenViewOnce = useCallback(() => {
    setFullscreenImageUrl((prev) => {
      if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
      return null;
    });
  }, []);

  // Cleanup call helper
  const cleanupCall = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    setCallState("idle");
    setIsMuted(false);
    setIsVideoOff(false);
    setHasLocalVideo(false);
  }, []);

  const sendSignal = useCallback(
    async (type: SignalMessage["type"], payload: unknown) => {
      try {
        await fetch("/api/signal", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          credentials: "same-origin",
          body: JSON.stringify({ type, payload }),
        });
      } catch {
        // Ignore transient signal errors
      }
    },
    [csrfToken]
  );

  const createPeerConnection = useCallback(() => {
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        void sendSignal("ice-candidate", { candidate: event.candidate.toJSON() });
      }
    };

    pc.ontrack = (event) => {
      remoteStreamRef.current = event.streams[0];
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    return pc;
  }, [sendSignal]);

  const handleIncomingSignal = useCallback(
    async (signal: SignalMessage) => {
      const payload = signal.payload || {};
      if (signal.type === "offer") {
        const isVideo = Boolean(payload.isVideo);
        const sdp = payload.sdp as RTCSessionDescriptionInit | undefined;
        if (!sdp) return;
        setIsVideoCall(isVideo);
        setCallState("ringing");
        pcRef.current = createPeerConnection();
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(sdp));
      } else if (signal.type === "answer") {
        const sdp = payload.sdp as RTCSessionDescriptionInit | undefined;
        if (pcRef.current && sdp) {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(sdp));
          setCallState("connected");
        }
      } else if (signal.type === "ice-candidate") {
        const candidate = payload.candidate as RTCIceCandidateInit | undefined;
        if (pcRef.current && candidate) {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
        }
      } else if (signal.type === "end-call") {
        cleanupCall();
      }
    },
    [cleanupCall, createPeerConnection]
  );

  // Lock screen and wipe in-memory messages when hidden (if configured for user)
  useEffect(() => {
    if (!profile.lockOnHide) return;

    const triggerLock = () => {
      if (document.visibilityState === "hidden") {
        setMessages([]);
        seenMsgIdsRef.current.clear();
        initialMessagesLoadedRef.current = false;
        cleanupCall();
        void fetch("/api/auth/lock", {
          method: "POST",
          headers: { "X-CSRF-Token": csrfToken },
          credentials: "same-origin",
          keepalive: true,
        });
        window.location.replace("/");
      }
    };

    const handlePageHide = () => {
      setMessages([]);
      void fetch("/api/auth/lock", {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
        credentials: "same-origin",
        keepalive: true,
      });
      window.location.replace("/");
    };

    document.addEventListener("visibilitychange", triggerLock);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      document.removeEventListener("visibilitychange", triggerLock);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [cleanupCall, csrfToken, profile.lockOnHide]);

  // Countdown timer (only if server profile supplies one)
  useEffect(() => {
    if (!profile.countdownTarget) return;
    const targetMs = new Date(profile.countdownTarget).getTime();
    if (!Number.isFinite(targetMs)) return;

    const calc = () => {
      const diff = targetMs - Date.now();
      if (diff <= 0) {
        setTimeLeft(null);
        return;
      }
      setTimeLeft({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        mins: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
        secs: Math.floor((diff % (1000 * 60)) / 1000),
      });
    };
    const initial = setTimeout(calc, 0);
    const timer = setInterval(calc, 1000);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, [profile.countdownTarget]);

  // Subscribe to Web Push notifications using authenticated VAPID endpoint
  useEffect(() => {
    let active = true;
    const registerPush = async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
      try {
        if (Notification.permission === "default") {
          await Notification.requestPermission().catch(() => {});
        }
        if (Notification.permission !== "granted" || !active) return;

        const keyRes = await fetch("/api/push/vapid-key", { credentials: "same-origin" });
        if (!keyRes.ok) return;
        const { publicKey } = (await keyRes.json()) as { publicKey?: string };
        if (!publicKey || !active) return;

        const reg = await navigator.serviceWorker.register("/sw.js");
        const subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: publicKey,
        });

        await fetch("/api/push/subscribe", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          credentials: "same-origin",
          body: JSON.stringify({ subscription }),
        });
      } catch {
        // Ignore push errors
      }
    };
    void registerPush();

    // Send throttled online notification via server (body/target chosen server-side)
    void fetch("/api/push/send", {
      method: "POST",
      headers: { "X-CSRF-Token": csrfToken },
      credentials: "same-origin",
    }).catch(() => {});

    return () => {
      active = false;
    };
  }, [csrfToken]);

  // Poll messages securely from our authenticated API
  useEffect(() => {
    let cancelled = false;

    const loadMessages = async () => {
      try {
        const res = await fetch("/api/messages", { credentials: "same-origin" });
        if (res.status === 401) {
          window.location.replace("/");
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as { messages?: ChatMessage[]; notice?: ServerNotice };
        if (cancelled || !Array.isArray(data.messages)) return;

        const incoming = data.messages;
        if (initialMessagesLoadedRef.current) {
          for (const m of incoming) {
            if (!seenMsgIdsRef.current.has(m.id) && !m.isMe) {
              const title = data.notice?.title || (profile.isDisguised ? "Library Update" : "New Message");
              const body = profile.isDisguised
                ? data.notice?.body || "New books are available to download."
                : m.message_type === "text"
                ? (m.text || "").slice(0, 100)
                : `Sent a ${m.message_type.replace("_", "-")}`;
              showToast(title, body);
              triggerNativeNotice(data.notice);
              if ("Notification" in window && Notification.permission === "granted") {
                try {
                  new Notification(title, { body });
                } catch {
                  // Ignore
                }
              }
              playLocalBeep();
            }
          }
        }

        seenMsgIdsRef.current = new Set(incoming.map((m) => m.id));
        initialMessagesLoadedRef.current = true;
        setMessages(incoming);
      } catch {
        // Ignore transient network errors
      }
    };

    void loadMessages();
    const interval = setInterval(() => void loadMessages(), 2500);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [profile.isDisguised, showToast]);

  // Poll presence + typing + WebRTC signals
  useEffect(() => {
    let cancelled = false;

    const heartbeat = async () => {
      try {
        const res = await fetch("/api/presence", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          credentials: "same-origin",
          body: JSON.stringify({ isTyping: typingRef.current }),
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          partner?: { online: boolean; typing: boolean; ip: string | null };
          notice?: ServerNotice;
          signals?: SignalMessage[];
        };

        const online = Boolean(data.partner?.online);
        const typing = Boolean(data.partner?.typing);
        setIsPartnerOnline(online);
        setIsPartnerTyping(typing);

        if (!initialPresenceRef.current && online && !prevOnlineRef.current) {
          const title = data.notice?.title || "Library Update";
          const body = data.notice?.body || "New content is available.";
          showToast(title, body);
          playLocalBeep();
          triggerNativeNotice(data.notice);
          if ("Notification" in window && Notification.permission === "granted") {
            try {
              new Notification(title, { body, icon: "/icon.svg" });
            } catch {}
          }
        }
        initialPresenceRef.current = false;
        prevOnlineRef.current = online;

        if (Array.isArray(data.signals)) {
          for (const s of data.signals) {
            void handleIncomingSignal(s);
          }
        }
      } catch {
        // Ignore transient errors
      }
    };

    void heartbeat();
    const interval = setInterval(() => void heartbeat(), 2500);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [csrfToken, handleIncomingSignal, profile.canSeePartnerMeta, profile.isDisguised, showToast]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    if (callState === "connected" || callState === "calling") {
      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      if (remoteVideoRef.current && remoteStreamRef.current) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
      }
    }
  }, [callState]);

  const initiateCall = async (video: boolean) => {
    setIsVideoCall(video);
    setCallState("calling");
    setHasLocalVideo(false);

    const pc = createPeerConnection();
    pcRef.current = pc;

    let hasLocalMedia = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video, audio: true });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      hasLocalMedia = true;
      if (video) setHasLocalVideo(true);
    } catch {
      // Fall back to receive-only
    }

    if (!hasLocalMedia) {
      pc.addTransceiver("audio", { direction: "recvonly" });
      if (video) pc.addTransceiver("video", { direction: "recvonly" });
    }

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await sendSignal("offer", { sdp: offer, isVideo: video });
  };

  const acceptCall = async () => {
    setCallState("connected");
    setHasLocalVideo(false);

    const pc = pcRef.current;
    if (!pc) return;

    let hasLocalMedia = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: isVideoCall, audio: true });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      hasLocalMedia = true;
      if (isVideoCall) setHasLocalVideo(true);
    } catch {
      // Fall back to receive-only
    }

    if (!hasLocalMedia) {
      pc.addTransceiver("audio", { direction: "recvonly" });
      if (isVideoCall) pc.addTransceiver("video", { direction: "recvonly" });
    }

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await sendSignal("answer", { sdp: answer });
  };

  const endCall = () => {
    void sendSignal("end-call", {});
    cleanupCall();
  };

  const toggleMute = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !t.enabled;
      });
      setIsMuted((prev) => !prev);
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((t) => {
        t.enabled = !t.enabled;
      });
      setIsVideoOff((prev) => !prev);
    }
  };

  const handleLogout = async () => {
    cleanupCall();
    setMessages([]);
    seenMsgIdsRef.current.clear();
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "X-CSRF-Token": csrfToken },
      credentials: "same-origin",
    }).catch(() => {});
    window.location.replace("/");
  };

  const handleTyping = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setNewMessage(val);
    typingRef.current = val.length > 0;
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      typingRef.current = false;
    }, 3000);
  };

  const sendTextMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = newMessage.trim();
    if (!content) return;

    const replyPreview = replyingTo
      ? replyingTo.message_type === "text"
        ? (replyingTo.text || "").slice(0, 60)
        : `[${replyingTo.message_type.toUpperCase()}]`
      : undefined;

    setNewMessage("");
    setReplyingTo(null);
    typingRef.current = false;

    const res = await fetch("/api/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      credentials: "same-origin",
      body: JSON.stringify({
        message_type: "text",
        content,
        replyPreview,
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as { message?: ChatMessage };
      if (data.message) {
        seenMsgIdsRef.current.add(data.message.id);
        setMessages((prev) => (prev.some((m) => m.id === data.message!.id) ? prev : [...prev, data.message!]));
      }
    } else {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      showToast("Error", err.error || "Message could not be sent.");
    }
  };

  const sendSticker = async (url: string) => {
    setShowStickers(false);
    const replyPreview = replyingTo
      ? replyingTo.message_type === "text"
        ? (replyingTo.text || "").slice(0, 60)
        : `[${replyingTo.message_type.toUpperCase()}]`
      : undefined;
    setReplyingTo(null);

    const res = await fetch("/api/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      credentials: "same-origin",
      body: JSON.stringify({
        message_type: "sticker",
        content: url,
        replyPreview,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { message?: ChatMessage };
      if (data.message) {
        seenMsgIdsRef.current.add(data.message.id);
        setMessages((prev) => (prev.some((m) => m.id === data.message!.id) ? prev : [...prev, data.message!]));
      }
    }
  };

  const handleDeleteMessage = async (id: string) => {
    setActiveMsgId(null);
    const res = await fetch(`/api/messages/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { "X-CSRF-Token": csrfToken },
      credentials: "same-origin",
    });
    if (res.ok) {
      setMessages((prev) => prev.filter((m) => m.id !== id));
    }
  };

  const handleReaction = async (msg: ChatMessage, emoji: string) => {
    setActiveMsgId(null);
    const res = await fetch(`/api/messages/${encodeURIComponent(msg.id)}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      credentials: "same-origin",
      body: JSON.stringify({ emoji }),
    });
    if (res.ok) {
      const data = (await res.json()) as { message?: ChatMessage };
      if (data.message) {
        setMessages((prev) => prev.map((m) => (m.id === msg.id ? data.message! : m)));
      }
    }
  };

  const handleViewOnce = async (msg: ChatMessage) => {
    try {
      const res = await fetch(`/api/media/${encodeURIComponent(msg.id)}?once=1`, {
        credentials: "same-origin",
      });
      if (!res.ok) {
        showToast("Unavailable", "This photo has already expired or been viewed.");
        setMessages((prev) => prev.filter((m) => m.id !== msg.id));
        return;
      }
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      setFullscreenImageUrl(objUrl);
      setMessages((prev) => prev.filter((m) => m.id !== msg.id));
    } catch {
      showToast("Error", "Could not open view-once photo.");
    }
  };

  const uploadMediaFile = async (file: File, type: "image" | "audio", viewOnce: boolean) => {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("type", type);
      form.append("viewOnce", String(viewOnce));

      const res = await fetch("/api/media/upload", {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
        credentials: "same-origin",
        body: form,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast("Upload failed", typeof data.error === "string" ? data.error : "Invalid file.");
        return;
      }

      if (data.message) {
        const msg = data.message as ChatMessage;
        seenMsgIdsRef.current.add(msg.id);
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await uploadMediaFile(file, "image", isViewOnce);
    setIsViewOnce(false);
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      let mimeType = "";
      if (MediaRecorder.isTypeSupported("audio/webm")) mimeType = "audio/webm";
      else if (MediaRecorder.isTypeSupported("audio/mp4")) mimeType = "audio/mp4";

      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      setRecordingTime(0);
      setIsRecordingPaused(false);

      if (recordingIntervalRef.current) clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        if (recordingIntervalRef.current) clearInterval(recordingIntervalRef.current);
        const chunks = audioChunksRef.current;
        stream.getTracks().forEach((t) => t.stop());

        if (chunks.length > 0) {
          const actualMime = recorder.mimeType || "audio/webm";
          const ext = actualMime.includes("mp4") ? "m4a" : "webm";
          const blob = new Blob(chunks, { type: actualMime });
          const file = new File([blob], `voice_${Date.now()}.${ext}`, { type: actualMime });
          await uploadMediaFile(file, "audio", false);
        }

        setIsRecording(false);
        setIsRecordingPaused(false);
        setRecordingTime(0);
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      showToast("Microphone", "Microphone permission is required for voice notes.");
    }
  };

  const pauseRecording = () => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.pause();
      setIsRecordingPaused(true);
      if (recordingIntervalRef.current) clearInterval(recordingIntervalRef.current);
    }
  };

  const resumeRecording = () => {
    if (mediaRecorderRef.current?.state === "paused") {
      mediaRecorderRef.current.resume();
      setIsRecordingPaused(false);
      recordingIntervalRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    }
  };

  const cancelRecording = () => {
    if (mediaRecorderRef.current) {
      audioChunksRef.current = [];
      mediaRecorderRef.current.stop();
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
    }
  };

  return (
    <div className="flex h-[100dvh] w-full flex-col bg-[#0d0d0f] text-gray-100 max-w-md mx-auto sm:border-x border-gray-800 shadow-2xl relative overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between bg-[#151518] p-3 sm:p-4 border-b border-gray-800/50 shadow-md z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-purple-600 to-indigo-500 p-[2px]">
            <div className="w-full h-full bg-[#151518] rounded-full flex items-center justify-center border-2 border-[#151518]">
              <span className="text-purple-400 font-semibold text-sm">
                {profile.partnerInitials}
              </span>
            </div>
          </div>
          <div className="flex flex-col">
            <span className="font-semibold text-gray-100 tracking-wide text-base">
              {profile.partnerInitials === "I" ? "I" : profile.partnerInitials === "C" ? "C" : profile.displayName}
            </span>
            {profile.countdownTarget && timeLeft && (
              <div className="text-[10px] text-pink-400 font-mono tracking-tighter bg-pink-500/10 px-1.5 rounded inline-block w-max mt-0.5 border border-pink-500/20">
                {timeLeft.days}d {timeLeft.hours}h {timeLeft.mins}m {timeLeft.secs}s ❤️
              </div>
            )}
            <div className="text-[11px] mt-0.5">
              {isPartnerOnline ? (
                isPartnerTyping ? (
                  <span className="text-purple-400 font-medium animate-pulse">Typing...</span>
                ) : (
                  <span className="text-purple-500 font-medium">Online</span>
                )
              ) : (
                <span className="text-gray-500">Offline</span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isPartnerOnline && (
            <button
              type="button"
              onClick={() => void initiateCall(false)}
              className="w-10 h-10 rounded-full bg-[#1c1c1e] flex items-center justify-center text-purple-500 hover:text-purple-400 transition"
              title="Voice Call"
            >
              📞
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="text-xs text-gray-500 hover:text-red-400 transition px-2"
          >
            Exit
          </button>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4 bg-[#0d0d0f]">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.isMe ? "justify-end" : "justify-start"}`}>
            <div
              className={`relative max-w-[85%] sm:max-w-[75%] px-4 py-2.5 ${
                msg.message_type === "sticker"
                  ? "bg-transparent"
                  : msg.isMe
                  ? "bg-gradient-to-r from-purple-600 to-purple-500 text-white rounded-2xl rounded-tr-sm shadow-[0_4px_15px_rgba(147,51,234,0.2)]"
                  : "bg-[#1e1e22] text-gray-200 rounded-2xl rounded-tl-sm border border-gray-800/50"
              } cursor-pointer break-words transition-all mb-2`}
              onClick={() => setActiveMsgId(activeMsgId === msg.id ? null : msg.id)}
            >
              {activeMsgId === msg.id && (
                <>
                  <div
                    className={`absolute ${
                      msg.isMe ? "-top-12 right-0" : "-top-12 left-0"
                    } flex gap-1 sm:gap-2 bg-gray-800 px-3 py-2 rounded-full shadow-xl border border-gray-700 z-50`}
                  >
                    {REACTION_OPTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleReaction(msg, emoji);
                        }}
                        className="hover:scale-125 transition transform text-lg sm:text-xl"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                  <div
                    className={`absolute ${
                      msg.isMe ? "-left-24" : "-right-24"
                    } top-1/2 -translate-y-1/2 flex gap-1 z-10`}
                  >
                    {!msg.isMe && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setReplyingTo(msg);
                          setActiveMsgId(null);
                        }}
                        className="bg-gray-700 hover:bg-gray-600 text-white w-8 h-8 rounded-full flex items-center justify-center text-sm shadow-md"
                        title="Reply"
                      >
                        ↩️
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowInfoForMsg(msg);
                        setActiveMsgId(null);
                      }}
                      className="bg-purple-500 hover:bg-purple-600 text-white w-8 h-8 rounded-full flex items-center justify-center text-sm shadow-md"
                      title="Message Info"
                    >
                      ℹ️
                    </button>
                    {msg.isMe && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDeleteMessage(msg.id);
                        }}
                        className="bg-red-500 hover:bg-red-600 text-white w-8 h-8 rounded-full flex items-center justify-center text-sm shadow-md"
                        title="Delete"
                      >
                        🗑️
                      </button>
                    )}
                  </div>
                </>
              )}

              {msg.replyPreview && (
                <div className="bg-black/20 border-l-4 border-white/50 p-2 rounded mb-2 text-xs opacity-80 italic overflow-hidden whitespace-nowrap text-ellipsis">
                  {msg.replyPreview}
                </div>
              )}

              {msg.message_type === "text" && (
                <p className="text-[15px] leading-relaxed whitespace-pre-wrap">{msg.text}</p>
              )}
              {msg.message_type === "image" && msg.mediaUrl && (
                <img
                  src={msg.mediaUrl}
                  alt="Media"
                  className="rounded-lg max-w-full cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEnlargedMedia({ url: msg.mediaUrl!, type: "image" });
                  }}
                />
              )}
              {msg.message_type === "video" && msg.mediaUrl && (
                <video src={msg.mediaUrl} controls className="rounded-lg max-w-full" preload="metadata" />
              )}
              {msg.message_type === "audio" && msg.mediaUrl && (
                <CustomAudioPlayer src={msg.mediaUrl} isMe={msg.isMe} />
              )}
              {msg.message_type === "sticker" && msg.mediaUrl && (
                <img src={msg.mediaUrl} alt="Sticker" className="w-32 h-32 object-contain drop-shadow-2xl" />
              )}
              {msg.message_type === "image_once" && (
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-xl">💣</span>
                  {msg.isMe ? (
                    <span className="italic opacity-80 font-medium">View-Once Sent</span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleViewOnce(msg);
                      }}
                      className="bg-purple-500 hover:bg-purple-400 text-white px-3 py-1.5 rounded-lg shadow-sm font-semibold"
                    >
                      View Photo
                    </button>
                  )}
                </div>
              )}

              {msg.reactions && (
                <div className={`flex gap-1 absolute -bottom-3 ${msg.isMe ? "right-2" : "left-2"} z-20`}>
                  {Object.entries(msg.reactions).map(([emoji, count]) => (
                    <span
                      key={emoji}
                      className="bg-[#1e1e22] text-[10px] px-1.5 py-0.5 rounded-full border border-gray-800 shadow-md text-white flex items-center gap-1"
                    >
                      {emoji} {count > 1 ? count : ""}
                    </span>
                  ))}
                </div>
              )}

              <div
                className={`flex items-center gap-1 mt-1 justify-end opacity-70 text-[10px] ${
                  msg.isMe ? "text-purple-100" : "text-gray-400"
                }`}
              >
                <span>
                  {new Date(msg.created_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
                {msg.isMe && (
                  <span className="ml-1 tracking-tighter font-bold text-[11px]">
                    {msg.read ? (
                      <span className="text-cyan-300">✓✓</span>
                    ) : (
                      <span className="text-purple-200">✓✓</span>
                    )}
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
        <div ref={chatEndRef} />
      </div>

      {/* Footer / Input */}
      <footer className="p-3 bg-[#151518] border-t border-gray-800/50 flex flex-col relative z-20">
        {showEmojiPicker && (
          <div className="absolute bottom-[100%] mb-2 left-2 right-2 bg-[#1e1e22] border border-gray-800 shadow-2xl rounded-2xl h-64 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-3 grid grid-cols-8 gap-2 content-start">
              {Object.entries(EMOJI_GROUPS).map(([category, items]) => (
                <React.Fragment key={category}>
                  <div className="col-span-8 text-xs font-semibold text-gray-500 mt-2 mb-1 uppercase tracking-wider">
                    {category}
                  </div>
                  {items.map((emoji) => (
                    <button
                      key={`${category}-${emoji}`}
                      type="button"
                      onClick={() => setNewMessage((prev) => prev + emoji)}
                      className="text-xl sm:text-2xl hover:scale-125 transition transform flex items-center justify-center"
                    >
                      {emoji}
                    </button>
                  ))}
                </React.Fragment>
              ))}
            </div>
          </div>
        )}

        {showStickers && (
          <div className="absolute bottom-[100%] mb-2 left-2 right-2 bg-[#1e1e22] border border-gray-800 shadow-2xl rounded-2xl p-3 grid grid-cols-4 sm:grid-cols-5 gap-3 max-h-56 overflow-y-auto">
            {STICKERS.map((url) => (
              <button
                key={url}
                type="button"
                onClick={() => void sendSticker(url)}
                className="p-2 hover:bg-gray-800 rounded-xl transition flex items-center justify-center"
              >
                <img src={url} alt="Sticker" className="w-16 h-16 object-contain" />
              </button>
            ))}
          </div>
        )}

        {replyingTo && (
          <div className="bg-[#1e1e22] border-l-4 border-purple-500 p-2 mb-2 rounded flex justify-between items-center text-sm text-gray-300 shadow-md">
            <div className="truncate pr-4">
              <span className="font-semibold text-purple-400 mr-2">Replying to:</span>
              {replyingTo.message_type === "text"
                ? replyingTo.text
                : `[${replyingTo.message_type.toUpperCase()}]`}
            </div>
            <button type="button" onClick={() => setReplyingTo(null)} className="text-gray-500 hover:text-white px-2">
              ✕
            </button>
          </div>
        )}

        {isRecording ? (
          <div className="flex items-center gap-2 w-full">
            <div className="flex-1 flex items-center gap-3 bg-[#1e1e22] border border-gray-800 rounded-3xl px-4 py-2">
              <button type="button" onClick={cancelRecording} className="text-gray-400 hover:text-red-400 text-xl p-1">
                🗑️
              </button>
              <div className="flex items-center gap-2 flex-1">
                <span
                  className={`w-2.5 h-2.5 rounded-full bg-red-500 ${isRecordingPaused ? "" : "animate-pulse"}`}
                />
                <span className="text-gray-200 font-medium font-mono text-sm w-10">
                  {Math.floor(recordingTime / 60)}:{(recordingTime % 60).toString().padStart(2, "0")}
                </span>
                <div className="flex-1 flex items-center justify-center gap-[2px] h-6 opacity-70">
                  {WAVEFORM_BARS.slice(0, 18).map((h, i) => (
                    <div
                      key={i}
                      className={`w-[3px] rounded-full ${isRecordingPaused ? "bg-gray-600" : "bg-purple-400 animate-pulse"}`}
                      style={{ height: isRecordingPaused ? "4px" : `${h}%` }}
                    />
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={isRecordingPaused ? resumeRecording : pauseRecording}
                className="text-purple-400 text-xl p-1"
              >
                {isRecordingPaused ? "▶️" : "⏸️"}
              </button>
            </div>
            <button
              type="button"
              onClick={stopRecording}
              className="w-10 h-10 sm:w-[50px] sm:h-[50px] rounded-full bg-gradient-to-tr from-purple-600 to-indigo-500 flex items-center justify-center text-white text-xl"
            >
              ➤
            </button>
          </div>
        ) : (
          <form onSubmit={sendTextMessage} className="flex items-end gap-1.5 sm:gap-2 w-full">
            <div className="flex-1 flex items-end gap-0.5 sm:gap-2 bg-[#1e1e22] border border-gray-800 rounded-3xl px-1 sm:px-2 py-1 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setShowEmojiPicker((v) => !v);
                  setShowStickers(false);
                }}
                className={`p-1.5 sm:p-2 text-lg sm:text-xl transition ${
                  showEmojiPicker ? "text-purple-400" : "opacity-60 hover:opacity-100"
                }`}
                title="Emojis"
              >
                😊
              </button>
              <input
                type="text"
                placeholder="Message"
                value={newMessage}
                onChange={handleTyping}
                maxLength={4000}
                className="flex-1 min-w-0 bg-transparent px-1 py-2 sm:py-2.5 text-[14px] sm:text-[15px] text-gray-100 placeholder-gray-500 focus:outline-none"
              />
              <label className="p-1.5 sm:p-2 text-lg sm:text-xl opacity-60 hover:opacity-100 transition cursor-pointer" title="Attach Media">
                📎
                <input type="file" accept="image/*,video/*" onChange={handleFileChange} className="hidden" />
              </label>
              <button
                type="button"
                onClick={() => setIsViewOnce((v) => !v)}
                className={`p-1.5 sm:p-2 text-lg sm:text-xl transition ${
                  isViewOnce ? "text-purple-500 opacity-100" : "opacity-60 hover:opacity-100"
                }`}
                title="View Once"
              >
                💣
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowStickers((v) => !v);
                  setShowEmojiPicker(false);
                }}
                className={`p-1.5 sm:p-2 text-lg sm:text-xl transition ${
                  showStickers ? "text-purple-400" : "opacity-60 hover:opacity-100"
                }`}
                title="Stickers"
              >
                🐶
              </button>
            </div>
            {newMessage.trim() ? (
              <button
                type="submit"
                disabled={uploading}
                className="w-10 h-10 sm:w-[50px] sm:h-[50px] rounded-full bg-gradient-to-tr from-purple-600 to-indigo-500 flex items-center justify-center text-white text-xl flex-shrink-0"
              >
                {uploading ? "..." : "➤"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startRecording()}
                className="w-10 h-10 sm:w-[50px] sm:h-[50px] rounded-full bg-[#1e1e22] border border-gray-700 flex items-center justify-center text-purple-400 text-xl flex-shrink-0"
              >
                🎙️
              </button>
            )}
          </form>
        )}
      </footer>

      {/* View-Once Fullscreen Overlay */}
      {fullscreenImageUrl && (
        <div className="fixed inset-0 z-[100] bg-black/95 flex flex-col items-center justify-center p-4 backdrop-blur-sm">
          <button
            type="button"
            onClick={closeFullscreenViewOnce}
            className="absolute top-6 right-6 text-white text-xl bg-gray-800 hover:bg-gray-700 rounded-full w-12 h-12 flex items-center justify-center"
          >
            ✕
          </button>
          <img src={fullscreenImageUrl} alt="View once" className="max-w-full max-h-[85vh] object-contain rounded-lg" />
          <p className="text-red-400 mt-6 text-sm animate-pulse font-medium">
            This photo has been permanently deleted from the server.
          </p>
        </div>
      )}

      {/* Enlarged Media Overlay */}
      {enlargedMedia && (
        <div
          className="fixed inset-0 z-[100] bg-black/95 flex flex-col items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setEnlargedMedia(null)}
        >
          <button
            type="button"
            onClick={() => setEnlargedMedia(null)}
            className="absolute top-6 right-6 text-white text-xl bg-gray-800 hover:bg-gray-700 rounded-full w-12 h-12 flex items-center justify-center"
          >
            ✕
          </button>
          {enlargedMedia.type === "image" ? (
            <img
              src={enlargedMedia.url}
              alt="Enlarged media"
              className="max-w-full max-h-[85vh] object-contain rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <video
              src={enlargedMedia.url}
              controls
              autoPlay
              className="max-w-full max-h-[85vh] object-contain rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
          )}
        </div>
      )}

      {/* Message Info Modal */}
      {showInfoForMsg && (
        <div
          className="fixed inset-0 z-[100] bg-black/80 flex flex-col items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setShowInfoForMsg(null)}
        >
          <div
            className="bg-gray-900 rounded-2xl p-6 w-full max-w-sm border border-gray-800 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-white border-b border-gray-800 pb-2 mb-4">
              Message Info
            </h3>
            <div className="mb-4 bg-gray-800 p-3 rounded-xl break-words text-sm text-gray-200">
              {showInfoForMsg.message_type === "text" && <p>{showInfoForMsg.text}</p>}
              {showInfoForMsg.message_type === "image" && <span className="italic text-gray-400">📷 Image Media</span>}
              {showInfoForMsg.message_type === "video" && <span className="italic text-gray-400">🎥 Video Media</span>}
              {showInfoForMsg.message_type === "audio" && <span className="italic text-gray-400">🎙️ Voice Note</span>}
              {showInfoForMsg.message_type === "sticker" && <span className="italic text-gray-400">✨ Sticker</span>}
              {showInfoForMsg.message_type === "image_once" && <span className="italic text-red-400">💣 View-Once Photo</span>}
            </div>
            <div className="space-y-4">
              <div className="flex justify-between items-center text-sm border-b border-gray-800/50 pb-3">
                <span className="text-gray-400">Delivered</span>
                <span className="text-gray-200">
                  {new Date(showInfoForMsg.created_at).toLocaleString([], {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </span>
              </div>
              <div className="flex justify-between items-start text-sm">
                <span className="text-gray-400">Read</span>
                <div className="text-right">
                  {showInfoForMsg.read ? (
                    <>
                      <div className="text-gray-200">
                        {showInfoForMsg.read_at
                          ? new Date(showInfoForMsg.read_at).toLocaleString([], {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })
                          : "Time Unavailable"}
                      </div>
                      {profile.canSeePartnerMeta && showInfoForMsg.read_by_ip && (
                        <div className="text-xs text-blue-400 mt-1 bg-blue-500/10 inline-block px-2 py-0.5 rounded font-mono">
                          IP: {showInfoForMsg.read_by_ip}
                        </div>
                      )}
                    </>
                  ) : (
                    <span className="text-gray-500 italic">Not read yet</span>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowInfoForMsg(null)}
              className="w-full mt-6 bg-blue-600 hover:bg-blue-500 text-white font-medium py-2.5 rounded-xl transition"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Call Overlay */}
      {callState !== "idle" && (
        <div className="fixed inset-0 z-[200] bg-gray-950 flex flex-col">
          {callState === "ringing" && (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
              <div className="w-24 h-24 bg-blue-600 rounded-full flex items-center justify-center text-4xl mb-6 animate-bounce">
                {isVideoCall ? "📹" : "📞"}
              </div>
              <h2 className="text-2xl font-semibold text-white mb-2">Live Tutor Session</h2>
              <p className="text-gray-400 mb-12">Incoming Request...</p>
              <div className="flex gap-8">
                <button type="button" onClick={endCall} className="w-16 h-16 bg-red-500 rounded-full text-2xl">
                  ✖
                </button>
                <button type="button" onClick={() => void acceptCall()} className="w-16 h-16 bg-green-500 rounded-full text-2xl animate-pulse">
                  📞
                </button>
              </div>
            </div>
          )}
          {callState === "calling" && (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
              <div className="w-24 h-24 bg-gray-800 rounded-full flex items-center justify-center text-4xl mb-6 border-2 border-gray-700">
                {isVideoCall ? "📹" : "📞"}
              </div>
              <h2 className="text-2xl font-semibold text-white mb-2">Requesting Session...</h2>
              <p className="text-gray-400 mb-12 animate-pulse">Waiting for answer...</p>
              <button type="button" onClick={endCall} className="w-16 h-16 bg-red-500 rounded-full text-2xl">
                ✖
              </button>
            </div>
          )}
          {callState === "connected" && (
            <div className="flex-1 relative bg-black">
              <video ref={remoteVideoRef} autoPlay playsInline className={`w-full h-full object-cover ${isVideoCall ? "" : "hidden"}`} />
              {!isVideoCall && (
                <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
                  <div className="w-32 h-32 bg-gray-800 rounded-full flex items-center justify-center text-5xl border border-gray-700">
                    🎧
                  </div>
                </div>
              )}
              <div className={`absolute top-4 right-4 w-24 sm:w-32 aspect-[3/4] bg-gray-800 rounded-xl overflow-hidden border-2 border-gray-700 z-10 ${hasLocalVideo ? "" : "hidden"}`}>
                <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              </div>
              <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-6 bg-gray-900/80 p-4 rounded-full backdrop-blur-md border border-gray-800 z-10">
                {isVideoCall && (
                  <button
                    type="button"
                    onClick={toggleVideo}
                    className={`w-14 h-14 rounded-full text-xl ${isVideoOff ? "bg-red-500" : "bg-gray-700"}`}
                  >
                    {isVideoOff ? "🚫" : "📹"}
                  </button>
                )}
                <button type="button" onClick={endCall} className="w-14 h-14 bg-red-500 rounded-full text-xl">
                  📞
                </button>
                <button
                  type="button"
                  onClick={toggleMute}
                  className={`w-14 h-14 rounded-full text-xl ${isMuted ? "bg-red-500" : "bg-gray-700"}`}
                >
                  {isMuted ? "🔇" : "🎤"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[200] bg-gray-900 border border-gray-700 shadow-2xl rounded-2xl p-4 flex items-start gap-3 max-w-sm w-[90%]">
          <div className="text-2xl">{toast.title.includes("Library") ? "📚" : "💬"}</div>
          <div className="flex-1">
            <h4 className="text-white font-semibold text-sm">{toast.title}</h4>
            <p className="text-gray-400 text-xs mt-1">{toast.body}</p>
          </div>
          <button type="button" onClick={() => setToast(null)} className="text-gray-500 hover:text-white">
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
