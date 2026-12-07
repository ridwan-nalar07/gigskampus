"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled application error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#f8faff] p-4 text-slate-900">
      <div className="max-w-md rounded-[24px] border border-slate-200/80 bg-white p-8 text-center shadow-soft">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-red-600">
          <AlertTriangle size={28} />
        </div>
        <h1 className="mt-4 text-xl font-black text-[#182b5b]">
          Terjadi Kesalahan Sistem
        </h1>
        <p className="mt-2 text-xs leading-6 text-slate-600">
          Maaf, halaman mengalami kendala saat dimuat. Silakan coba muat ulang atau kembali ke beranda.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2862dc] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#1e53c5]"
          >
            <RefreshCw size={14} />
            <span>Coba Lagi</span>
          </button>
          <Link
            href="/"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
