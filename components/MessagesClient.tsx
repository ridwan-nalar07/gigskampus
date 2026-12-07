"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BadgeCheck,
  CheckCheck,
  ExternalLink,
  MessageSquare,
  RefreshCw,
  Send,
  Store
} from "lucide-react";
import { formatDateTimeID, formatRupiah, getInitials } from "@/lib/constants";

export interface ChatParticipant {
  id: string;
  name: string;
  avatar: string | null;
  faculty: string | null;
  major: string | null;
  verificationStatus: string;
}

export interface ConversationItem {
  id: string;
  gigId: string | null;
  buyerId: string;
  sellerId: string;
  updatedAt: string;
  gig: { id: string; title: string; price: number; thumbnailUrl: string | null } | null;
  buyer: ChatParticipant;
  seller: ChatParticipant;
  lastMessage: {
    id: string;
    content: string;
    senderId: string;
    isRead: boolean;
    createdAt: string;
  } | null;
  unreadCount: number;
}

export interface ChatMessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  isRead: boolean;
  createdAt: string;
  sender: { id: string; name: string; avatar: string | null };
}

interface MessagesClientProps {
  currentUserId: string;
  initialConversations: ConversationItem[];
  initialSelectedId: string | null;
  initialMessages: ChatMessageItem[];
}

export function MessagesClient({
  currentUserId,
  initialConversations,
  initialSelectedId,
  initialMessages
}: MessagesClientProps) {
  const router = useRouter();
  const [conversations, setConversations] =
    useState<ConversationItem[]>(initialConversations);
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [messages, setMessages] = useState<ChatMessageItem[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  const activeConversation =
    conversations.find((c) => c.id === selectedId) ?? null;

  const getCounterparty = (conv: ConversationItem): ChatParticipant =>
    conv.buyerId === currentUserId ? conv.seller : conv.buyer;

  const loadThread = useCallback(
    async (convId: string, silent = false) => {
      if (!silent) {
        setLoadingThread(true);
        setError("");
      }
      try {
        const res = await fetch(`/api/conversations/${convId}/messages`);
        const data = (await res.json().catch(() => ({}))) as {
          messages?: ChatMessageItem[];
          error?: string;
        };
        if (!res.ok || !data.messages) {
          if (!silent) setError(data.error || "Gagal memuat pesan.");
          return;
        }
        setMessages(data.messages);
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c))
        );
      } catch {
        if (!silent) setError("Koneksi bermasalah saat memuat pesan.");
      } finally {
        if (!silent) setLoadingThread(false);
      }
    },
    []
  );

  const refreshInbox = useCallback(async () => {
    try {
      const res = await fetch("/api/conversations");
      const data = (await res.json().catch(() => ({}))) as {
        conversations?: ConversationItem[];
      };
      if (res.ok && data.conversations) {
        setConversations(data.conversations);
      }
    } catch {
      // Ignore silent background polling failure
    }
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, selectedId]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void refreshInbox();
      if (selectedId) {
        void loadThread(selectedId, true);
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [selectedId, loadThread, refreshInbox]);

  async function handleSelectConversation(convId: string) {
    setSelectedId(convId);
    router.replace(`/dashboard/messages?chat=${convId}`, { scroll: false });
    await loadThread(convId);
    router.refresh();
  }

  async function handleSend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId) return;
    const trimmed = draft.trim();
    if (!trimmed) return;

    setError("");
    setSending(true);

    try {
      const res = await fetch(`/api/conversations/${selectedId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed })
      });

      const data = (await res.json().catch(() => ({}))) as {
        message?: ChatMessageItem;
        error?: string;
      };

      if (!res.ok || !data.message) {
        setError(data.error || "Gagal mengirim pesan.");
        return;
      }

      const newMsg = data.message;
      setMessages((prev) => [...prev, newMsg]);
      setDraft("");
      setConversations((prev) => {
        const updated = prev.map((c) =>
          c.id === selectedId
            ? {
                ...c,
                updatedAt: newMsg.createdAt,
                lastMessage: {
                  id: newMsg.id,
                  content: newMsg.content,
                  senderId: newMsg.senderId,
                  isRead: newMsg.isRead,
                  createdAt: newMsg.createdAt
                }
              }
            : c
        );
        return [...updated].sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
      });
    } catch {
      setError("Koneksi bermasalah saat mengirim pesan.");
    } finally {
      setSending(false);
    }
  }

  if (conversations.length === 0) {
    return (
      <div className="rounded-[20px] border border-dashed border-slate-200 bg-white p-10 text-center shadow-sm">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#eff5ff] text-[#245bd6]">
          <MessageSquare size={22} />
        </div>
        <h2 className="mt-4 text-base font-black text-[#182b5b]">Belum Ada Percakapan</h2>
        <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-slate-500">
          Mulai diskusi dengan penyedia jasa dari halaman detail jasa atau halaman detail pesanan Anda.
        </p>
        <Link
          href="/gigs"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#2862dc] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#1e53c5]"
        >
          <Store size={15} />
          <span>Jelajah Jasa Mahasiswa</span>
        </Link>
      </div>
    );
  }

  const activeCounterparty = activeConversation
    ? getCounterparty(activeConversation)
    : null;

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Conversation List */}
      <section className="overflow-hidden rounded-[20px] border border-slate-200/80 bg-white shadow-sm lg:col-span-4">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
          <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
            Percakapan ({conversations.length})
          </h2>
          <button
            type="button"
            onClick={() => void refreshInbox()}
            title="Muat ulang percakapan"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-[#245bd6]"
          >
            <RefreshCw size={14} />
          </button>
        </div>

        <div className="max-h-[540px] divide-y divide-slate-100 overflow-y-auto">
          {conversations.map((conv) => {
            const other = getCounterparty(conv);
            const isSelected = conv.id === selectedId;
            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => void handleSelectConversation(conv.id)}
                className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition ${
                  isSelected
                    ? "bg-[#eff5ff]/85"
                    : "hover:bg-slate-50"
                }`}
              >
                <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-[#eff5ff] text-xs font-black text-[#245bd6] ring-1 ring-blue-100">
                  {other.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={other.avatar} alt={other.name} className="h-full w-full object-cover" />
                  ) : (
                    getInitials(other.name)
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1 truncate text-xs font-extrabold text-[#182b5b]">
                      <span className="truncate">{other.name}</span>
                      {other.verificationStatus === "VERIFIED" && (
                        <BadgeCheck size={13} className="shrink-0 text-emerald-600" />
                      )}
                    </p>
                    {conv.unreadCount > 0 && (
                      <span className="rounded-full bg-[#ff922e] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>

                  {conv.gig && (
                    <p className="mt-0.5 truncate text-[11px] font-semibold text-[#245bd6]">
                      {conv.gig.title}
                    </p>
                  )}

                  <p className="mt-1 truncate text-[11px] text-slate-500">
                    {conv.lastMessage
                      ? `${conv.lastMessage.senderId === currentUserId ? "Anda: " : ""}${conv.lastMessage.content}`
                      : "Belum ada pesan — mulai obrolan"}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Chat Thread */}
      <section className="flex h-[580px] flex-col overflow-hidden rounded-[20px] border border-slate-200/80 bg-white shadow-sm lg:col-span-8">
        {activeConversation && activeCounterparty ? (
          <>
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-[#eff5ff] text-xs font-black text-[#245bd6]">
                  {activeCounterparty.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={activeCounterparty.avatar}
                      alt={activeCounterparty.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getInitials(activeCounterparty.name)
                  )}
                </div>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 truncate text-sm font-black text-[#182b5b]">
                    <span>{activeCounterparty.name}</span>
                    {activeCounterparty.verificationStatus === "VERIFIED" && (
                      <BadgeCheck size={15} className="shrink-0 text-emerald-600" />
                    )}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {[activeCounterparty.faculty, activeCounterparty.major]
                      .filter(Boolean)
                      .join(" • ") || "Mahasiswa GigsKampus"}
                  </p>
                </div>
              </div>

              {activeConversation.gig && (
                <Link
                  href={`/gigs/${activeConversation.gig.id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-[#182b5b] transition hover:border-blue-300 hover:bg-[#eff5ff] hover:text-[#245bd6]"
                >
                  <span className="max-w-[180px] truncate">{activeConversation.gig.title}</span>
                  <span className="text-slate-400">•</span>
                  <span>{formatRupiah(activeConversation.gig.price)}</span>
                  <ExternalLink size={12} />
                </Link>
              )}
            </header>

            {error && (
              <div className="mx-5 mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700">
                <AlertCircle size={15} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex-1 space-y-3 overflow-y-auto bg-[#f8faff]/70 p-5">
              {loadingThread ? (
                <p className="py-12 text-center text-xs font-semibold text-slate-400">
                  Memuat pesan...
                </p>
              ) : messages.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-sm font-bold text-[#182b5b]">Mulai percakapan</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Tanyakan ruang lingkup jasa, estimasi waktu, atau detail kebutuhan Anda.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const mine = msg.senderId === currentUserId;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs leading-6 shadow-sm ${
                          mine
                            ? "rounded-br-md bg-[#2862dc] text-white"
                            : "rounded-bl-md border border-slate-200/80 bg-white text-slate-800"
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                      </div>
                      <span className="mt-1 inline-flex items-center gap-1 px-1 text-[10px] text-slate-400">
                        <span>{formatDateTimeID(msg.createdAt)}</span>
                        {mine && msg.isRead && (
                          <CheckCheck size={12} className="text-[#2862dc]" />
                        )}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={endRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="flex items-center gap-2.5 border-t border-slate-100 bg-white p-4"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={2000}
                placeholder="Tulis pesan untuk berdiskusi..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none transition focus:border-[#2862dc] focus:bg-white"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2862dc] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#1e53c5] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send size={14} />
                <span>{sending ? "Mengirim..." : "Kirim"}</span>
              </button>
            </form>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <MessageSquare size={28} className="text-slate-300" />
            <p className="mt-3 text-sm font-bold text-[#182b5b]">
              Pilih percakapan untuk mulai membaca pesan
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
