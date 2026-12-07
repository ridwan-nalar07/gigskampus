import Link from "next/link";
import { ArrowLeft, SearchX, Store } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#f8faff] text-slate-900">
      <header className="bg-[#101114] text-white">
        <div className="mx-auto flex h-[68px] w-[min(1160px,calc(100%-32px))] items-center justify-between">
          <BrandLogo />
          <Link
            href="/gigs"
            className="rounded-xl bg-[#2862dc] px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#1e53c5]"
          >
            Katalog Jasa
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-[min(1160px,calc(100%-32px))] flex-1 items-center justify-center py-12">
        <div className="max-w-md rounded-[24px] border border-slate-200/80 bg-white p-8 text-center shadow-soft">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#eff5ff] text-[#245bd6]">
            <SearchX size={28} />
          </div>
          <p className="mt-4 text-xs font-black uppercase tracking-widest text-[#245bd6]">
            Error 404
          </p>
          <h1 className="mt-1.5 text-2xl font-black tracking-tight text-[#182b5b]">
            Halaman Tidak Ditemukan
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Halaman, jasa, atau pesanan yang Anda cari tidak tersedia atau telah dipindahkan.
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <ArrowLeft size={14} />
              <span>Kembali ke Beranda</span>
            </Link>
            <Link
              href="/gigs"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2862dc] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#1e53c5]"
            >
              <Store size={14} />
              <span>Jelajah Katalog Jasa</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
