"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Archive,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  PlusCircle,
  Power,
  RotateCcw,
  Search,
  Star,
  Trash2
} from "lucide-react";
import {
  formatDateID,
  formatRupiah,
  GIG_STATUS_META,
  type GigStatus
} from "@/lib/constants";
import { ConfirmModal } from "@/components/ConfirmModal";

export interface ManagedGig {
  id: string;
  title: string;
  slug: string;
  description: string;
  price: number;
  deliveryDays: number;
  revisions: number;
  thumbnailUrl: string | null;
  status: string;
  isActive: boolean;
  createdAt: string;
  avgRating?: number | null;
  categoryId: string;
  category: { id: string; name: string; slug: string };
  _count: { orders: number; reviews: number };
}

export function GigManager({ initialGigs }: { initialGigs: ManagedGig[] }) {
  const [gigs, setGigs] = useState<ManagedGig[]>(initialGigs);
  const [filter, setFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<ManagedGig | null>(null);

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredGigs = gigs.filter((g) => {
    const matchesStatus = filter === "ALL" || g.status === filter;
    const matchesSearch =
      !normalizedSearch ||
      g.title.toLowerCase().includes(normalizedSearch) ||
      g.category.name.toLowerCase().includes(normalizedSearch);
    return matchesStatus && matchesSearch;
  });

  async function handleStatusChange(gig: ManagedGig, nextStatus: GigStatus) {
    setError("");
    setSuccess("");
    setBusyId(gig.id);

    try {
      const res = await fetch(`/api/gigs/${gig.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus })
      });

      const data = (await res.json().catch(() => ({}))) as {
        gig?: ManagedGig;
        error?: string;
      };

      if (!res.ok || !data.gig) {
        setError(data.error || "Gagal mengubah status jasa.");
        return;
      }

      setGigs((prev) =>
        prev.map((item) =>
          item.id === gig.id
            ? { ...item, ...data.gig!, avgRating: item.avgRating }
            : item
        )
      );
      setSuccess(
        `Status "${gig.title}" diubah menjadi ${GIG_STATUS_META[nextStatus].label}.`
      );
    } catch {
      setError("Koneksi bermasalah saat memperbarui status.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDeleteOrArchive() {
    if (!confirmTarget) return;
    setError("");
    setSuccess("");
    setBusyId(confirmTarget.id);

    try {
      const res = await fetch(`/api/gigs/${confirmTarget.id}`, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as {
        archived?: boolean;
        message?: string;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error || "Gagal memproses jasa.");
        return;
      }

      if (data.archived) {
        setGigs((prev) =>
          prev.map((item) =>
            item.id === confirmTarget.id
              ? { ...item, status: "ARCHIVED", isActive: false }
              : item
          )
        );
      } else {
        setGigs((prev) => prev.filter((item) => item.id !== confirmTarget.id));
      }

      setSuccess(data.message || "Jasa berhasil diproses.");
      setConfirmTarget(null);
    } catch {
      setError("Koneksi bermasalah.");
    } finally {
      setBusyId(null);
    }
  }

  const tabs = [
    { key: "ALL", label: `Semua (${gigs.length})` },
    {
      key: "PUBLISHED",
      label: `Dipublikasikan (${gigs.filter((g) => g.status === "PUBLISHED").length})`
    },
    { key: "DRAFT", label: `Draft (${gigs.filter((g) => g.status === "DRAFT").length})` },
    {
      key: "INACTIVE",
      label: `Nonaktif (${gigs.filter((g) => g.status === "INACTIVE").length})`
    },
    {
      key: "ARCHIVED",
      label: `Diarsipkan (${gigs.filter((g) => g.status === "ARCHIVED").length})`
    }
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul atau kategori jasa..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none focus:border-[#2862dc]"
          />
        </div>

        <Link
          href="/dashboard/gigs/new"
          className="inline-flex items-center gap-2 rounded-xl bg-[#2862dc] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#1e53c5]"
        >
          <PlusCircle size={15} />
          <span>Tambah Jasa Baru</span>
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              filter === tab.key
                ? "border-[#2862dc] bg-[#2862dc] text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-[#245bd6]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
          <CheckCircle2 size={15} />
          <span>{success}</span>
        </div>
      )}

      {filteredGigs.length === 0 ? (
        <div className="rounded-[20px] border border-dashed border-slate-200 bg-white p-10 text-center shadow-sm">
          <p className="text-sm font-bold text-[#182b5b]">
            Tidak ada jasa pada filter ini.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Buat jasa baru atau ubah kata kunci pencarian untuk melihat layanan Anda.
          </p>
          <Link
            href="/dashboard/gigs/new"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#2862dc] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e53c5]"
          >
            <PlusCircle size={14} />
            <span>Tambah Jasa</span>
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredGigs.map((gig) => {
            const statusMeta = GIG_STATUS_META[gig.status as GigStatus] ?? {
              label: gig.status,
              className: "bg-slate-100 text-slate-600"
            };
            const isBusy = busyId === gig.id;
            const isArchived = gig.status === "ARCHIVED";

            return (
              <div
                key={gig.id}
                className="flex flex-col justify-between rounded-[20px] border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-blue-200"
              >
                <div className="flex gap-4">
                  <div className="grid h-16 w-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-100 bg-slate-50 text-slate-400">
                    {gig.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={gig.thumbnailUrl}
                        alt={gig.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImageIcon size={20} />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-[#245bd6]">
                        {gig.category.name}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${statusMeta.className}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <h2 className="mt-1.5 truncate text-sm font-extrabold text-[#182b5b]">
                      {gig.title}
                    </h2>
                    <p className="mt-1 text-xs font-black text-[#182b5b]">
                      {formatRupiah(gig.price)}
                      <span className="ml-2 font-medium text-slate-500">
                        • {gig.deliveryDays} hari • {gig.revisions}x revisi
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <span className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-500">
                    <span>{gig._count.orders} pesanan</span>
                    {gig.avgRating !== null && gig.avgRating !== undefined && (
                      <span className="inline-flex items-center gap-0.5 text-amber-600">
                        <Star size={11} className="fill-amber-400 text-amber-400" />
                        {gig.avgRating.toFixed(1)}
                      </span>
                    )}
                    <span>• {formatDateID(gig.createdAt)}</span>
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link
                      href={`/gigs/${gig.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:border-blue-300 hover:text-[#245bd6]"
                    >
                      <ExternalLink size={12} />
                      <span>Detail</span>
                    </Link>

                    <Link
                      href={`/dashboard/gigs/${gig.id}/edit`}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-[#245bd6] hover:bg-blue-100"
                    >
                      <Edit3 size={12} />
                      <span>Edit</span>
                    </Link>

                    {gig.status === "PUBLISHED" ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleStatusChange(gig, "INACTIVE")}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-200 disabled:opacity-60"
                      >
                        <Power size={12} />
                        <span>Nonaktifkan</span>
                      </button>
                    ) : isArchived ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleStatusChange(gig, "DRAFT")}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-700 hover:bg-amber-100 disabled:opacity-60"
                      >
                        <RotateCcw size={12} />
                        <span>Pulihkan</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleStatusChange(gig, "PUBLISHED")}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-60"
                      >
                        <Power size={12} />
                        <span>Publikasikan</span>
                      </button>
                    )}

                    {!(isArchived && gig._count.orders > 0) && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmTarget(gig)}
                        className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-600 hover:bg-red-100 disabled:opacity-60"
                      >
                        {gig._count.orders > 0 ? <Archive size={12} /> : <Trash2 size={12} />}
                        <span>{gig._count.orders > 0 ? "Arsipkan" : "Hapus"}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={confirmTarget !== null}
        title={
          confirmTarget && confirmTarget._count.orders > 0
            ? "Arsipkan Jasa Ini?"
            : "Hapus Jasa Ini?"
        }
        description={
          confirmTarget && confirmTarget._count.orders > 0
            ? `Jasa "${confirmTarget.title}" memiliki ${confirmTarget._count.orders} riwayat pesanan sehingga akan diarsipkan agar riwayat transaksi tetap terjaga.`
            : `Jasa "${confirmTarget?.title ?? ""}" akan dihapus permanen dari database.`
        }
        confirmLabel={
          confirmTarget && confirmTarget._count.orders > 0 ? "Ya, Arsipkan" : "Ya, Hapus"
        }
        loading={busyId !== null}
        onConfirm={() => void confirmDeleteOrArchive()}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
