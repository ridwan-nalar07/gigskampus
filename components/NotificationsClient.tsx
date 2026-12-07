"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Bell, Check, CheckCheck, ExternalLink, Trash2 } from "lucide-react";
import { formatDateTimeID } from "@/lib/constants";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

export function NotificationsClient({
  initialItems
}: {
  initialItems: NotificationItem[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [filter, setFilter] = useState<"ALL" | "UNREAD">("ALL");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const unreadCount = items.filter((item) => !item.isRead).length;
  const visibleItems =
    filter === "UNREAD" ? items.filter((item) => !item.isRead) : items;

  async function markOneRead(item: NotificationItem, navigate = false) {
    setError("");
    if (!item.isRead) {
      try {
        const res = await fetch("/api/notifications", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: item.id })
        });
        if (!res.ok) {
          setError("Gagal memperbarui status notifikasi.");
          return;
        }
        setItems((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
        );
        router.refresh();
      } catch {
        setError("Koneksi bermasalah saat memperbarui notifikasi.");
        return;
      }
    }
    if (navigate && item.link) {
      router.push(item.link);
    }
  }

  async function markAllRead() {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({})
      });
      if (!res.ok) {
        setError("Gagal menandai semua notifikasi.");
        return;
      }
      setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
      router.refresh();
    } catch {
      setError("Koneksi bermasalah.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteNotification(id: string) {
    setError("");
    try {
      const res = await fetch(`/api/notifications/${id}`, { method: "DELETE" });
      if (!res.ok) {
        setError("Gagal menghapus notifikasi.");
        return;
      }
      setItems((prev) => prev.filter((item) => item.id !== id));
      router.refresh();
    } catch {
      setError("Koneksi bermasalah saat menghapus notifikasi.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter("ALL")}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              filter === "ALL"
                ? "border-[#2862dc] bg-[#2862dc] text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-blue-300"
            }`}
          >
            Semua ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("UNREAD")}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              filter === "UNREAD"
                ? "border-[#2862dc] bg-[#2862dc] text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-blue-300"
            }`}
          >
            Belum Dibaca ({unreadCount})
          </button>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void markAllRead()}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#eff5ff] px-4 py-2 text-xs font-bold text-[#245bd6] transition hover:bg-blue-100 disabled:opacity-60"
          >
            <CheckCheck size={15} />
            <span>{busy ? "Memproses..." : "Tandai Semua Dibaca"}</span>
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          <AlertCircle size={15} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {visibleItems.length === 0 ? (
        <div className="rounded-[20px] border border-dashed border-slate-200 bg-white p-10 text-center shadow-sm">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#eff5ff] text-[#245bd6]">
            <Bell size={22} />
          </div>
          <p className="mt-4 text-sm font-bold text-[#182b5b]">
            {filter === "UNREAD"
              ? "Semua notifikasi sudah dibaca"
              : "Belum ada notifikasi"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Pemberitahuan aktivitas pesanan, pesan, dan akun akan tampil di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => (
            <div
              key={item.id}
              className={`rounded-[20px] border p-5 shadow-sm transition ${
                item.isRead
                  ? "border-slate-200/80 bg-white"
                  : "border-blue-200 bg-[#eff5ff]/55"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {!item.isRead && (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#2862dc]" />
                    )}
                    <h2 className="text-sm font-extrabold text-[#182b5b]">{item.title}</h2>
                  </div>
                  <p className="mt-1.5 text-xs leading-6 text-slate-600">{item.message}</p>
                  <p className="mt-2 text-[11px] text-slate-400">
                    {formatDateTimeID(item.createdAt)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {item.link && (
                    <button
                      type="button"
                      onClick={() => void markOneRead(item, true)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#2862dc] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#1e53c5]"
                    >
                      <span>Buka</span>
                      <ExternalLink size={12} />
                    </button>
                  )}
                  {!item.isRead && (
                    <button
                      type="button"
                      onClick={() => void markOneRead(item, false)}
                      title="Tandai sudah dibaca"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                    >
                      <Check size={12} />
                      <span>Dibaca</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void deleteNotification(item.id)}
                    aria-label="Hapus notifikasi"
                    className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
