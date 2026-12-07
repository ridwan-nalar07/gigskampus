export const GIG_STATUSES = ["DRAFT", "PUBLISHED", "INACTIVE", "ARCHIVED"] as const;
export type GigStatus = (typeof GIG_STATUSES)[number];

export const GIG_STATUS_META: Record<
  GigStatus,
  { label: string; className: string }
> = {
  PUBLISHED: { label: "Dipublikasikan", className: "bg-emerald-50 text-emerald-700" },
  DRAFT: { label: "Draft", className: "bg-amber-50 text-amber-700" },
  INACTIVE: { label: "Nonaktif", className: "bg-slate-200 text-slate-700" },
  ARCHIVED: { label: "Diarsipkan", className: "bg-slate-100 text-slate-500" }
};

export const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "WAITING_SELLER",
  "WAITING_CONFIRMATION",
  "ACCEPTED",
  "IN_PROGRESS",
  "SUBMITTED",
  "WAITING_RESULT",
  "REVISION_REQUESTED",
  "COMPLETED",
  "PAYMENT_FAILED",
  "REJECTED",
  "CANCELLED",
  "EXPIRED"
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  "PENDING_PAYMENT",
  "WAITING_SELLER",
  "WAITING_CONFIRMATION",
  "ACCEPTED",
  "IN_PROGRESS",
  "SUBMITTED",
  "WAITING_RESULT",
  "REVISION_REQUESTED"
];

export const ORDER_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  PENDING_PAYMENT: {
    label: "Menunggu Pembayaran",
    className: "bg-amber-50 text-amber-700"
  },
  WAITING_SELLER: {
    label: "Menunggu Konfirmasi",
    className: "bg-amber-50 text-amber-700"
  },
  WAITING_CONFIRMATION: {
    label: "Menunggu Konfirmasi",
    className: "bg-amber-50 text-amber-700"
  },
  ACCEPTED: {
    label: "Diterima",
    className: "bg-blue-50 text-[#245bd6]"
  },
  IN_PROGRESS: {
    label: "Sedang Dikerjakan",
    className: "bg-indigo-50 text-indigo-700"
  },
  SUBMITTED: {
    label: "Menunggu Hasil",
    className: "bg-cyan-50 text-cyan-700"
  },
  WAITING_RESULT: {
    label: "Menunggu Hasil",
    className: "bg-cyan-50 text-cyan-700"
  },
  REVISION_REQUESTED: {
    label: "Meminta Revisi",
    className: "bg-orange-50 text-orange-700"
  },
  COMPLETED: {
    label: "Selesai",
    className: "bg-emerald-50 text-emerald-700"
  },
  PAYMENT_FAILED: {
    label: "Pembayaran Gagal",
    className: "bg-red-50 text-red-700"
  },
  REJECTED: {
    label: "Ditolak",
    className: "bg-red-50 text-red-700"
  },
  CANCELLED: {
    label: "Dibatalkan",
    className: "bg-slate-200 text-slate-700"
  },
  EXPIRED: {
    label: "Kedaluwarsa",
    className: "bg-slate-200 text-slate-600"
  }
};

export const PAYMENT_STATUSES = [
  "PENDING",
  "WAITING_FOR_PAYMENT",
  "PAID",
  "FAILED",
  "EXPIRED",
  "REFUNDED"
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  PENDING: { label: "Menunggu Metode", className: "bg-slate-100 text-slate-700" },
  WAITING_FOR_PAYMENT: {
    label: "Menunggu Pembayaran",
    className: "bg-amber-50 text-amber-700"
  },
  PAID: { label: "Lunas", className: "bg-emerald-50 text-emerald-700" },
  FAILED: { label: "Gagal", className: "bg-red-50 text-red-700" },
  EXPIRED: { label: "Kedaluwarsa", className: "bg-slate-200 text-slate-600" },
  REFUNDED: { label: "Dikembalikan", className: "bg-blue-50 text-[#245bd6]" },
  SIMULATED_PAID: {
    label: "Lunas (Simulasi)",
    className: "bg-emerald-50 text-emerald-700"
  },
  SIMULATED_REFUNDED: {
    label: "Dikembalikan (Simulasi)",
    className: "bg-amber-50 text-amber-700"
  }
};

export const PAYMENT_METHODS = [
  "VIRTUAL_ACCOUNT",
  "QRIS",
  "BANK_TRANSFER"
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_META: Record<
  PaymentMethod,
  { label: string; description: string }
> = {
  VIRTUAL_ACCOUNT: {
    label: "Virtual Account",
    description: "Pembayaran otomatis melalui nomor Virtual Account bank."
  },
  QRIS: {
    label: "QRIS",
    description: "Pembayaran instan melalui pemindaian kode QRIS."
  },
  BANK_TRANSFER: {
    label: "Transfer Bank",
    description: "Transfer antarbank melalui penyedia pembayaran."
  }
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  VIRTUAL_ACCOUNT: "Virtual Account",
  QRIS: "QRIS",
  BANK_TRANSFER: "Transfer Bank",
  SIMULASI_PEMBAYARAN_KAMPUS: "Simulasi Pembayaran Kampus"
};

export const VERIFICATION_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  UNVERIFIED: {
    label: "Belum Diverifikasi",
    className: "bg-slate-100 text-slate-700"
  },
  PENDING: {
    label: "Menunggu Pemeriksaan",
    className: "bg-amber-50 text-amber-700"
  },
  VERIFIED: {
    label: "Terverifikasi",
    className: "bg-emerald-50 text-emerald-700"
  },
  REJECTED: {
    label: "Ditolak",
    className: "bg-red-50 text-red-700"
  }
};

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(amount);
}

export function formatDateID(date: Date | string): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(typeof date === "string" ? new Date(date) : date);
}

export function formatDateTimeID(date: Date | string): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(typeof date === "string" ? new Date(date) : date);
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
