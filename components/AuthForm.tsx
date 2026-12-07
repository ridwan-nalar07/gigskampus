"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  Sparkles,
  User
} from "lucide-react";

interface AuthFormProps {
  nextPath?: string;
}

const DEMO_ACCOUNTS = [
  {
    label: "Rafi Pratama",
    tag: "Mahasiswa",
    email: "rafi@mhs.uinsgd.ac.id",
    password: "Demo123!"
  },
  {
    label: "Nadia Putri",
    tag: "Terverifikasi",
    email: "nadia@student.gigskampus.test",
    password: "Demo123!"
  },
  {
    label: "Admin Simulasi",
    tag: "Admin",
    email: "admin@student.gigskampus.test",
    password: "Demo123!"
  }
] as const;

export function AuthForm({ nextPath = "/dashboard" }: AuthFormProps) {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };

      if (!res.ok) {
        setError(data.error || "Terjadi kesalahan. Silakan periksa input Anda.");
        setLoading(false);
        return;
      }

      router.push(nextPath || "/dashboard");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi beberapa saat.");
      setLoading(false);
    }
  }

  function fillDemoAccount(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError("");
  }

  return (
    <div className="mx-auto w-full max-w-[460px] rounded-[24px] border border-slate-200/80 bg-white p-7 shadow-soft sm:p-9">
      <h1 className="text-2xl font-black tracking-tight text-[#182b5b]">
        Masuk ke GigsKampus
      </h1>
      <p className="mt-1.5 text-sm text-slate-600">
        Masuk untuk mengakses dashboard, mengelola jasa, berdiskusi, dan memesan layanan mahasiswa.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
          >
            Email Mahasiswa *
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@mhs.uinsgd.ac.id"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#2862dc] focus:bg-white focus:ring-4 focus:ring-blue-500/10"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
          >
            Password *
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 pr-11 text-sm text-slate-900 outline-none transition focus:border-[#2862dc] focus:bg-white focus:ring-4 focus:ring-blue-500/10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2862dc] px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-blue-900/15 transition hover:bg-[#1e53c5] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span>{loading ? "Memproses..." : "Masuk ke Dashboard"}</span>
          {!loading && <ArrowRight size={17} />}
        </button>
      </form>

      <div className="mt-6 rounded-2xl border border-blue-100 bg-[#eff5ff]/70 p-4">
        <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-[#245bd6]">
          <Sparkles size={13} />
          <span>Akun Demo Simulasi (Klik untuk isi otomatis)</span>
        </div>
        <div className="mt-2.5 space-y-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => fillDemoAccount(acc.email, acc.password)}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-blue-100 bg-white px-3 py-2 text-left transition hover:border-[#2862dc] hover:bg-blue-50/50"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#eff5ff] text-[#245bd6]">
                  {acc.tag === "Admin" ? <ShieldCheck size={14} /> : <User size={14} />}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#182b5b]">{acc.label}</p>
                  <p className="truncate text-[11px] text-slate-500">{acc.email}</p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                {acc.tag}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-2.5 text-[11px] text-slate-500">
          Password semua akun simulasi: <code className="rounded bg-white px-1.5 py-0.5 font-bold text-[#182b5b]">Demo123!</code>
        </p>
      </div>
    </div>
  );
}
