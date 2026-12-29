export type SessionStage = "2fa" | "decoy" | "chat" | "locked";

export interface UserProfile {
  displayName: string;
  partnerInitials: string;
  isDisguised: boolean;
  lockOnHide: boolean;
  canSeePartnerMeta: boolean;
  countdownTarget: string | null;
}

export interface ChatMessage {
  id: string;
  isMe: boolean;
  message_type: "text" | "image" | "video" | "audio" | "sticker" | "image_once";
  text?: string;
  replyPreview?: string | null;
  mediaUrl?: string | null;
  reactions: Record<string, number> | null;
  read: boolean;
  read_at: string | null;
  read_by_ip: string | null;
  created_at: string;
}

export interface SignalMessage {
  id: string;
  type: "offer" | "answer" | "ice-candidate" | "end-call";
  payload: Record<string, unknown> | null;
}
