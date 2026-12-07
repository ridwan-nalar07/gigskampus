"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  History,
  Send,
  ShieldAlert,
  UserCheck,
  XCircle
} from "lucide-react";
import { formatDateTimeID, VERIFICATION_STATUS_META } from "@/lib/constants";

interface VerificationRequestItem {
  id: string;
  studentId: string;
  faculty: string;
  major: string;
  documentNote: string;
  status: string;
  rejectionReason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  user?: { id: string; name: string; email: string };
}

interface VerificationClientProps {
  user: {
    id: string;
    name: string;
    email: string;
    studentId: string | null;
    faculty: string | null;
    major: string | null;
    role: string;
    verificationStatus: string;
    verificationNote: string | null;
  };
  myRequests: VerificationRequestItem[];
  pendingAdminRequests: VerificationRequestItem[];
  reviewedAdminRequests?: VerificationRequestItem[];
}

export function VerificationClient({
  user,
  myRequests,
  pendingAdminRequests,
  reviewedAdminRequests = []
}: VerificationClientProps) {
  const router = useRouter();
  const [status, setStatus] = useState(user.verificationStatus);
  const [studentId, setStudentId] = useState(user.studentId ?? "");
  const [faculty, setFaculty] = useState(user.faculty ?? "");
  const [major, setMajor] = useState(user.major ?? "");
  const [documentNote, setDocumentNote] = useState("");
  const [requests, setRequests] = useState<VerificationRequestItem[]>(myRequests);
  const [adminQueue, setAdminQueue] = useState<VerificationRequestItem[]>(
    pendingAdminRequests
  );
  const [reviewedHistory, setReviewedHistory] = useState<VerificationRequestItem[]>(
    reviewedAdminRequests
  );
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});

  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const statusMeta = VERIFICATION_STATUS_META[status] ?? {
    label: status,
    className: "bg-slate-100 text-slate-700"
  };

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, faculty, major, documentNote })
      });

      const data = (await res.json().catch(() => ({}))) as {
        request?: VerificationRequestItem;
        error?: string;
      };

      if (!res.ok || !data.request) {
        setError(data.error || "Gagal mengirim pengajuan verifikasi.");
        return;
      }

      setStatus("PENDING");
      setRequests((prev) => [data.request!, ...prev]);
      setDocumentNote("");
      setSuccess("Pengajuan verifikasi internal berhasil dikirim.");
      router.refresh();
    } catch {
      setError("Koneksi bermasalah saat mengirim pengajuan.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdminReview(id: string, decision: "VERIFIED" | "REJECTED") {
    setError("");
    setSuccess("");

    const reason = (rejectReasons[id] ?? "").trim();
    if (decision === "REJECTED" && reason.length < 5) {
      setError("Alasan penolakan minimal 5 karakter sebelum menolak pengajuan.");
      return;
    }

    setBusyId(id);

    try {
      const res = await fetch(`/api/verification/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          rejectionReason: reason
        })
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Gagal memproses keputusan verifikasi.");
        return;
      }

      const processed = adminQueue.find((item) => item.id === id);
      setAdminQueue((prev) => prev.filter((item) => item.id !== id));
      if (processed) {
        setReviewedHistory((prev) => [
          {
            ...processed,
            status: decision,
            rejectionReason: decision === "REJECTED" ? reason : null,
            reviewedAt: new Date().toISOString()
          },
          ...prev
        ]);
      }

      setSuccess(
        decision === "VERIFIED"
          ? "Pengajuan mahasiswa disetujui melalui verifikasi internal."
          : "Pengajuan mahasiswa ditolak."
      );
      router.refresh();
    } catch {
      setError("Koneksi bermasalah.");
    } finally {
      setBusyId(null);
    }
  }

  const canSubmit = status === "UNVERIFIED" || status === "REJECTED";

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
        >
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700"
        >
          <CheckCircle2 size={16} />
          <span>{success}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-[20px] border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-black text-[#182b5b]">Status Akun Mahasiswa</h2>
            <span
              className={`rounded-full px-3.5 py-1 text-xs font-extrabold ${statusMeta.className}`}
            >
              {statusMeta.label}
            </span>
          </div>

          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs leading-5 text-amber-900">
            <ShieldAlert size={18} className="mt-0.5 shrink-0 text-amber-600" />
            <div>
              <p className="font-bold">Catatan Verifikasi Internal</p>
              <p className="mt-0.5">
                Fitur ini merupakan proses verifikasi internal GigsKampus dan bukan integrasi
                atau verifikasi resmi dari sistem UIN Sunan Gunung Djati Bandung maupun PTIPD.
              </p>
            </div>
          </div>

          {status === "REJECTED" && user.verificationNote && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
              <p className="font-extrabold">Alasan Penolakan Terakhir:</p>
              <p className="mt-1">{user.verificationNote}</p>
            </div>
          )}

          {canSubmit ? (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <h3 className="text-sm font-extrabold text-[#182b5b]">
                {status === "REJECTED"
                  ? "Kirim Ulang Pengajuan Verifikasi"
                  : "Ajukan Verifikasi Mahasiswa"}
              </h3>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    NIM *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={5}
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    placeholder="1227050101"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Fakultas *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={faculty}
                    onChange={(e) => setFaculty(e.target.value)}
                    placeholder="Sains dan Teknologi"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Program Studi *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={major}
                    onChange={(e) => setMajor(e.target.value)}
                    placeholder="Teknik Informatika"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                  Keterangan / Nomor KTM *
                </label>
                <textarea
                  required
                  minLength={10}
                  rows={3}
                  value={documentNote}
                  onChange={(e) => setDocumentNote(e.target.value)}
                  placeholder="Contoh: Mahasiswa aktif angkatan 2022, nomor KTM #UIN-2022-101."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#2862dc] px-5 py-3 text-sm font-extrabold text-white transition hover:bg-[#1e53c5] disabled:opacity-60"
              >
                <Send size={15} />
                <span>{submitting ? "Mengirim..." : "Kirim Pengajuan Verifikasi"}</span>
              </button>
            </form>
          ) : (
            <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50 p-4 text-xs text-slate-600">
              {status === "PENDING"
                ? "Pengajuan Anda sedang menunggu pemeriksaan oleh admin."
                : "Akun Anda sudah berstatus Terverifikasi melalui proses internal."}
            </div>
          )}
        </div>

        {/* Riwayat Pengajuan */}
        <div className="rounded-[20px] border border-slate-200/80 bg-white p-6 shadow-sm">
          <h2 className="text-base font-black text-[#182b5b]">Riwayat Pengajuan</h2>
          {requests.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">Belum ada pengajuan verifikasi.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {requests.map((req) => {
                const meta = VERIFICATION_STATUS_META[req.status] ?? {
                  label: req.status,
                  className: "bg-slate-100 text-slate-700"
                };
                return (
                  <div
                    key={req.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#182b5b]">NIM {req.studentId}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600">
                      {req.faculty} • {req.major}
                    </p>
                    <p className="mt-1 text-slate-500">{req.documentNote}</p>
                    {req.rejectionReason && (
                      <p className="mt-1 font-semibold text-red-600">
                        Alasan: {req.rejectionReason}
                      </p>
                    )}
                    <p className="mt-1.5 text-[10px] text-slate-400">
                      Dikirim {formatDateTimeID(req.submittedAt)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Panel Pemeriksa Internal (Hanya tampil untuk role ADMIN) */}
      {user.role === "ADMIN" && (
        <div className="space-y-5">
          <section className="rounded-[20px] border border-blue-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <UserCheck size={18} className="text-[#2862dc]" />
              <h2 className="text-lg font-black text-[#182b5b]">
                Panel Pemeriksa Admin ({adminQueue.length} Menunggu)
              </h2>
            </div>

            {adminQueue.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                Tidak ada pengajuan verifikasi yang menunggu pemeriksaan.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {adminQueue.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 lg:flex-row lg:items-center"
                  >
                    <div className="text-xs">
                      <p className="text-sm font-extrabold text-[#182b5b]">
                        {item.user?.name} ({item.user?.email})
                      </p>
                      <p className="mt-1 text-slate-600">
                        NIM {item.studentId} • {item.faculty} — {item.major}
                      </p>
                      <p className="mt-1 text-slate-500">{item.documentNote}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={rejectReasons[item.id] ?? ""}
                        onChange={(e) =>
                          setRejectReasons((prev) => ({
                            ...prev,
                            [item.id]: e.target.value
                          }))
                        }
                        placeholder="Alasan jika ditolak (min. 5 karakter)..."
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-red-400"
                      />
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleAdminReview(item.id, "VERIFIED")}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <CheckCircle2 size={14} />
                        <span>Setujui</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleAdminReview(item.id, "REJECTED")}
                        className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
                      >
                        <XCircle size={14} />
                        <span>Tolak</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {reviewedHistory.length > 0 && (
            <section className="rounded-[20px] border border-slate-200/80 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <History size={17} className="text-slate-500" />
                <h2 className="text-base font-black text-[#182b5b]">
                  Riwayat Pemeriksaan Terbaru
                </h2>
              </div>
              <div className="mt-4 divide-y divide-slate-100">
                {reviewedHistory.map((item) => {
                  const meta = VERIFICATION_STATUS_META[item.status] ?? {
                    label: item.status,
                    className: "bg-slate-100 text-slate-700"
                  };
                  return (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs first:pt-0 last:pb-0"
                    >
                      <div>
                        <p className="font-bold text-[#182b5b]">
                          {item.user?.name} • NIM {item.studentId}
                        </p>
                        <p className="text-slate-500">
                          {item.faculty} — {item.major}
                          {item.rejectionReason ? ` • Alasan: ${item.rejectionReason}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {item.reviewedAt && (
                          <span className="text-[10px] text-slate-400">
                            {formatDateTimeID(item.reviewedAt)}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
