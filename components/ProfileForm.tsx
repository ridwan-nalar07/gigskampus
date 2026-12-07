"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Save,
  Trash2,
  User
} from "lucide-react";

interface ProfileFormProps {
  user: {
    name: string;
    email: string;
    studentId: string | null;
    university: string;
    faculty: string | null;
    major: string | null;
    bio: string | null;
    phone: string | null;
    avatar: string | null;
  };
}

export function ProfileForm({ user }: ProfileFormProps) {
  const router = useRouter();

  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [studentId, setStudentId] = useState(user.studentId ?? "");
  const [faculty, setFaculty] = useState(user.faculty ?? "");
  const [major, setMajor] = useState(user.major ?? "");
  const [bio, setBio] = useState(user.bio ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [avatar, setAvatar] = useState<string | null>(user.avatar);
  const [avatarDirty, setAvatarDirty] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState("");
  const [pwSuccess, setPwSuccess] = useState("");

  async function handleAvatarUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;

    setError("");
    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      setError("Foto profil harus berformat JPG, PNG, atau WEBP.");
      input.value = "";
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Ukuran foto profil maksimal 2 MB.");
      input.value = "";
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "avatars");

      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.url) {
        setError(data.error || "Gagal mengunggah foto profil.");
        return;
      }
      setAvatar(data.url);
      setAvatarDirty(true);
    } catch {
      setError("Gagal mengunggah foto profil.");
    } finally {
      setUploading(false);
      input.value = "";
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);

    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          studentId,
          faculty,
          major,
          bio,
          phone,
          avatar
        })
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Gagal memperbarui profil.");
        return;
      }

      setAvatarDirty(false);
      setSuccess("Profil mahasiswa berhasil diperbarui.");
      router.refresh();
    } catch {
      setError("Koneksi bermasalah saat menyimpan profil.");
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPwError("");
    setPwSuccess("");

    if (newPassword !== confirmPassword) {
      setPwError("Konfirmasi password baru tidak cocok.");
      return;
    }

    setPwSaving(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword })
      });

      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setPwError(data.error || "Gagal mengubah password.");
        return;
      }

      setPwSuccess(data.message || "Password berhasil diperbarui.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      router.refresh();
    } catch {
      setPwError("Koneksi bermasalah saat mengubah password.");
    } finally {
      setPwSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Form Profil */}
      <div className="rounded-[20px] border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8 lg:col-span-2">
        <h2 className="text-lg font-black text-[#182b5b]">Informasi Mahasiswa</h2>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700"
          >
            <CheckCircle2 size={16} />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full border border-slate-200 bg-[#eff5ff] text-[#245bd6]">
              {avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatar} alt="Foto profil" className="h-full w-full object-cover" />
              ) : (
                <User size={26} />
              )}
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-blue-300 hover:bg-[#eff5ff] hover:text-[#245bd6]">
                  <ImagePlus size={14} />
                  <span>{uploading ? "Mengunggah..." : "Ubah Foto Profil"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleAvatarUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
                {avatar && (
                  <button
                    type="button"
                    onClick={() => {
                      setAvatar(null);
                      setAvatarDirty(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100"
                  >
                    <Trash2 size={13} />
                    <span>Hapus</span>
                  </button>
                )}
              </div>
              {avatarDirty && (
                <p className="text-[11px] font-semibold text-amber-700">
                  Klik &quot;Simpan Perubahan Profil&quot; untuk menerapkan perubahan foto.
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-name"
                className="mb-1 block text-xs font-bold uppercase text-slate-600"
              >
                Nama Lengkap *
              </label>
              <input
                id="profile-name"
                type="text"
                required
                minLength={3}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="mb-1 block text-xs font-bold uppercase text-slate-600"
              >
                Email Mahasiswa *
              </label>
              <input
                id="profile-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="profile-nim"
                className="mb-1 block text-xs font-bold uppercase text-slate-600"
              >
                NIM
              </label>
              <input
                id="profile-nim"
                type="text"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
              />
            </div>
            <div>
              <label
                htmlFor="profile-faculty"
                className="mb-1 block text-xs font-bold uppercase text-slate-600"
              >
                Fakultas
              </label>
              <input
                id="profile-faculty"
                type="text"
                value={faculty}
                onChange={(e) => setFaculty(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
              />
            </div>
            <div>
              <label
                htmlFor="profile-major"
                className="mb-1 block text-xs font-bold uppercase text-slate-600"
              >
                Program Studi
              </label>
              <input
                id="profile-major"
                type="text"
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-phone"
                className="mb-1 block text-xs font-bold uppercase text-slate-600"
              >
                Nomor Kontak / WhatsApp (Opsional)
              </label>
              <input
                id="profile-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="081234567890"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500">
                Universitas
              </label>
              <input
                type="text"
                disabled
                value={user.university}
                className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500"
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor="profile-bio"
                className="block text-xs font-bold uppercase text-slate-600"
              >
                Deskripsi / Bio Singkat
              </label>
              <span className="text-[11px] text-slate-400">{bio.length}/500</span>
            </div>
            <textarea
              id="profile-bio"
              rows={3}
              maxLength={500}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Ceritakan keahlian atau pengalaman Anda..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={saving || uploading}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2862dc] px-5 py-3 text-sm font-extrabold text-white transition hover:bg-[#1e53c5] disabled:opacity-60"
          >
            <Save size={16} />
            <span>{saving ? "Menyimpan..." : "Simpan Perubahan Profil"}</span>
          </button>
        </form>
      </div>

      {/* Form Ubah Password */}
      <div className="rounded-[20px] border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <KeyRound size={18} className="text-[#2862dc]" />
          <h2 className="text-lg font-black text-[#182b5b]">Ubah Password</h2>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Masukkan password lama Anda untuk menetapkan password baru.
        </p>

        {pwError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700"
          >
            {pwError}
          </div>
        )}
        {pwSuccess && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700"
          >
            {pwSuccess}
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="pw-current"
              className="mb-1 block text-xs font-bold uppercase text-slate-600"
            >
              Password Lama *
            </label>
            <div className="relative">
              <input
                id="pw-current"
                type={showCurrentPw ? "text" : "password"}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 pr-10 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPw((v) => !v)}
                aria-label="Toggle password lama"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showCurrentPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="pw-new"
              className="mb-1 block text-xs font-bold uppercase text-slate-600"
            >
              Password Baru (min. 6 karakter) *
            </label>
            <div className="relative">
              <input
                id="pw-new"
                type={showNewPw ? "text" : "password"}
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 pr-10 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowNewPw((v) => !v)}
                aria-label="Toggle password baru"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showNewPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="pw-confirm"
              className="mb-1 block text-xs font-bold uppercase text-slate-600"
            >
              Konfirmasi Password Baru *
            </label>
            <div className="relative">
              <input
                id="pw-confirm"
                type={showConfirmPw ? "text" : "password"}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 pr-10 text-sm outline-none focus:border-[#2862dc] focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPw((v) => !v)}
                aria-label="Toggle konfirmasi password baru"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showConfirmPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={pwSaving}
            className="w-full rounded-xl bg-[#142b62] px-4 py-3 text-xs font-extrabold text-white transition hover:bg-[#182b5b] disabled:opacity-60"
          >
            {pwSaving ? "Memperbarui..." : "Perbarui Password"}
          </button>
        </form>
      </div>
    </div>
  );
}
