"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ImagePlus,
  Save,
  Send,
  Trash2
} from "lucide-react";
import { formatRupiah, type GigStatus } from "@/lib/constants";

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
}

interface GigFormProps {
  mode: "create" | "edit";
  categories: CategoryOption[];
  initialData?: {
    id: string;
    title: string;
    categoryId: string;
    description: string;
    additionalInfo: string | null;
    price: number;
    deliveryDays: number;
    revisions: number;
    thumbnailUrl: string | null;
    status: string;
  };
}

export function GigForm({ mode, categories, initialData }: GigFormProps) {
  const router = useRouter();

  const [title, setTitle] = useState(initialData?.title ?? "");
  const [categoryId, setCategoryId] = useState(
    initialData?.categoryId ?? categories[0]?.id ?? ""
  );
  const [description, setDescription] = useState(initialData?.description ?? "");
  const [additionalInfo, setAdditionalInfo] = useState(
    initialData?.additionalInfo ?? ""
  );
  const [price, setPrice] = useState(String(initialData?.price ?? 50000));
  const [deliveryDays, setDeliveryDays] = useState(
    String(initialData?.deliveryDays ?? 3)
  );
  const [revisions, setRevisions] = useState(String(initialData?.revisions ?? 2));
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(
    initialData?.thumbnailUrl ?? null
  );
  const [status, setStatus] = useState<GigStatus>(
    (initialData?.status as GigStatus) ?? "PUBLISHED"
  );

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const numericPrice = Number(price);
  const showPricePreview = Number.isFinite(numericPrice) && numericPrice > 0;

  async function handleImageChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;

    setError("");
    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setError("Format gambar harus JPG, PNG, atau WEBP.");
      input.value = "";
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Ukuran gambar maksimal 2 MB.");
      input.value = "";
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "gigs");

      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };

      if (!res.ok || !data.url) {
        setError(data.error || "Gagal mengunggah thumbnail.");
        return;
      }

      setThumbnailUrl(data.url);
    } catch {
      setError("Gagal mengunggah gambar. Periksa koneksi Anda.");
    } finally {
      setUploading(false);
      input.value = "";
    }
  }

  async function submitGig(overrideStatus?: GigStatus) {
    setError("");
    setSuccess("");
    setSubmitting(true);

    const targetStatus = overrideStatus ?? status;

    try {
      const endpoint =
        mode === "edit" && initialData
          ? `/api/gigs/${initialData.id}`
          : "/api/gigs";
      const method = mode === "edit" ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          categoryId,
          description,
          additionalInfo,
          price: Number(price),
          deliveryDays: Number(deliveryDays),
          revisions: Number(revisions),
          thumbnailUrl,
          status: targetStatus
        })
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan jasa.");
        setSubmitting(false);
        return;
      }

      setSuccess(
        mode === "edit"
          ? "Perubahan jasa berhasil disimpan."
          : targetStatus === "DRAFT"
            ? "Jasa berhasil disimpan sebagai Draft."
            : targetStatus === "INACTIVE"
              ? "Jasa berhasil disimpan sebagai Nonaktif."
              : "Jasa berhasil dipublikasikan!"
      );

      setTimeout(() => {
        router.push("/dashboard/gigs");
        router.refresh();
      }, 600);
    } catch {
      setError("Tidak dapat terhubung ke server.");
      setSubmitting(false);
    }
  }

  const primaryButtonLabel = submitting
    ? "Menyimpan..."
    : mode === "edit"
      ? "Simpan Perubahan"
      : status === "PUBLISHED"
        ? "Simpan & Publikasikan"
        : status === "DRAFT"
          ? "Simpan sebagai Draft"
          : "Simpan sebagai Nonaktif";

  return (
    <div className="max-w-3xl rounded-[24px] border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <Link
          href="/dashboard/gigs"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#245bd6] hover:underline"
        >
          <ArrowLeft size={14} />
          <span>Kembali ke Jasa Saya</span>
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
        >
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700"
        >
          <CheckCircle2 size={16} />
          <span>{success}</span>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitGig();
        }}
        className="space-y-5"
      >
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="gig-title"
              className="block text-xs font-bold uppercase text-slate-600"
            >
              Judul Jasa *
            </label>
            <span className="text-[11px] text-slate-400">
              {title.trim().length}/120
            </span>
          </div>
          <input
            id="gig-title"
            type="text"
            required
            minLength={5}
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Desain Poster & Feed Instagram Event Kampus"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="gig-category"
              className="mb-1.5 block text-xs font-bold uppercase text-slate-600"
            >
              Kategori *
            </label>
            <select
              id="gig-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="gig-status"
              className="mb-1.5 block text-xs font-bold uppercase text-slate-600"
            >
              Status Publikasi *
            </label>
            <select
              id="gig-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as GigStatus)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
            >
              <option value="PUBLISHED">Published (Tampil di Katalog)</option>
              <option value="DRAFT">Draft (Disimpan Pribadi)</option>
              <option value="INACTIVE">Inactive (Nonaktif Sementara)</option>
              {mode === "edit" && <option value="ARCHIVED">Archived (Diarsipkan)</option>}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="gig-price"
              className="mb-1.5 block text-xs font-bold uppercase text-slate-600"
            >
              Harga (Rp) *
            </label>
            <input
              id="gig-price"
              type="number"
              required
              min={5000}
              max={50000000}
              step={1000}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
            />
            {showPricePreview && (
              <p className="mt-1 text-[11px] font-semibold text-slate-500">
                Pratinjau: {formatRupiah(numericPrice)}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor="gig-days"
              className="mb-1.5 block text-xs font-bold uppercase text-slate-600"
            >
              Estimasi Pengerjaan (Hari) *
            </label>
            <input
              id="gig-days"
              type="number"
              required
              min={1}
              max={60}
              value={deliveryDays}
              onChange={(e) => setDeliveryDays(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
            />
          </div>
          <div>
            <label
              htmlFor="gig-revisions"
              className="mb-1.5 block text-xs font-bold uppercase text-slate-600"
            >
              Jumlah Revisi *
            </label>
            <input
              id="gig-revisions"
              type="number"
              required
              min={0}
              max={20}
              value={revisions}
              onChange={(e) => setRevisions(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="gig-description"
              className="block text-xs font-bold uppercase text-slate-600"
            >
              Deskripsi Jasa *
            </label>
            <span className="text-[11px] text-slate-400">
              {description.trim().length}/2000
            </span>
          </div>
          <textarea
            id="gig-description"
            required
            minLength={15}
            maxLength={2000}
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Jelaskan ruang lingkup layanan, deliverable, dan syarat pengerjaan..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
          />
        </div>

        <div>
          <label htmlFor="gig-additional" className="mb-1.5 block text-xs font-bold uppercase text-slate-600">
            Informasi Tambahan yang Diperlukan Pembeli (Opsional)
          </label>
          <textarea
            id="gig-additional"
            maxLength={500}
            rows={2}
            value={additionalInfo}
            onChange={(e) => setAdditionalInfo(e.target.value)}
            placeholder="Contoh: Sertakan referensi warna, ukuran file, atau link materi."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase text-slate-600">
            Thumbnail / Gambar Jasa (Opsional, JPG/PNG/WEBP maks. 2 MB)
          </label>
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:border-blue-300 hover:bg-[#eff5ff] hover:text-[#245bd6]">
              <ImagePlus size={16} />
              <span>{uploading ? "Mengunggah..." : "Pilih Gambar"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageChange}
                disabled={uploading}
                className="hidden"
              />
            </label>

            {thumbnailUrl && (
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={thumbnailUrl}
                  alt="Preview thumbnail jasa"
                  className="h-14 w-20 rounded-xl border border-slate-200 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setThumbnailUrl(null)}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-100"
                >
                  <Trash2 size={13} />
                  <span>Hapus</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
          <button
            type="submit"
            disabled={submitting || uploading}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2862dc] px-5 py-3 text-sm font-extrabold text-white transition hover:bg-[#1e53c5] disabled:opacity-60"
          >
            <Send size={15} />
            <span>{primaryButtonLabel}</span>
          </button>

          {mode === "create" && status !== "DRAFT" && (
            <button
              type="button"
              disabled={submitting || uploading}
              onClick={() => void submitGig("DRAFT")}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              <Save size={15} />
              <span>Simpan Draft</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
