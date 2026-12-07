"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageSquare } from "lucide-react";

interface StartChatButtonProps {
  gigId?: string;
  orderId?: string;
  label?: string;
  className?: string;
}

export function StartChatButton({
  gigId,
  orderId,
  label = "Hubungi Penjual",
  className
}: StartChatButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleStartChat() {
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gigId, orderId })
      });

      const data = (await res.json().catch(() => ({}))) as {
        conversation?: { id: string };
        error?: string;
      };

      if (!res.ok || !data.conversation) {
        setError(data.error || "Gagal membuka percakapan.");
        setLoading(false);
        return;
      }

      router.push(`/dashboard/messages?chat=${data.conversation.id}`);
      router.refresh();
    } catch {
      setError("Koneksi bermasalah. Coba lagi.");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        disabled={loading}
        onClick={() => void handleStartChat()}
        className={
          className ??
          "flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-extrabold text-[#182b5b] transition hover:border-blue-300 hover:bg-[#eff5ff] hover:text-[#245bd6] disabled:opacity-60"
        }
      >
        <MessageSquare size={15} />
        <span>{loading ? "Membuka Chat..." : label}</span>
      </button>
      {error && <p className="text-[11px] font-semibold text-red-600">{error}</p>}
    </div>
  );
}
