import { GIG_STATUSES, type GigStatus } from "@/lib/constants";

export const ALLOWED_STUDENT_DOMAINS = [
  "@mhs.uinsgd.ac.id",
  "@student.gigskampus.test"
] as const;

const LOCAL_UPLOAD_REGEX =
  /^\/api\/uploads\/(gigs|avatars)\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isAllowedStudentEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  if (!isValidEmailFormat(normalized)) return false;
  return ALLOWED_STUDENT_DOMAINS.some((domain) => normalized.endsWith(domain));
}

export function isValidLocalUploadUrl(url: string): boolean {
  return LOCAL_UPLOAD_REGEX.test(url);
}

export function isSafeExternalUrl(url: string): boolean {
  if (!url || url.length > 1000) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function sanitizeRedirectPath(
  nextPath: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!nextPath || typeof nextPath !== "string") return fallback;
  const trimmed = nextPath.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\r\n\0]/.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}

export function validateLoginInput(body: unknown):
  | { ok: true; data: { email: string; password: string } }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Data login tidak valid." };
  }

  const input = body as Record<string, unknown>;
  const email = typeof input.email === "string" ? normalizeEmail(input.email) : "";
  const password = typeof input.password === "string" ? input.password : "";

  if (!isValidEmailFormat(email)) {
    return { ok: false, error: "Masukkan alamat email yang valid." };
  }

  if (!password) {
    return { ok: false, error: "Password wajib diisi." };
  }

  return { ok: true, data: { email, password } };
}

export function validateGigInput(body: unknown):
  | {
      ok: true;
      data: {
        title: string;
        description: string;
        additionalInfo: string | null;
        price: number;
        deliveryDays: number;
        revisions: number;
        categoryId: string;
        thumbnailUrl: string | null;
        status: GigStatus;
        isActive: boolean;
      };
    }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Data jasa tidak valid." };
  }

  const input = body as Record<string, unknown>;
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const description = typeof input.description === "string" ? input.description.trim() : "";
  const additionalInfo =
    typeof input.additionalInfo === "string" && input.additionalInfo.trim()
      ? input.additionalInfo.trim()
      : null;
  const categoryId = typeof input.categoryId === "string" ? input.categoryId.trim() : "";
  const rawPrice = Number(input.price);
  const rawDays = Number(input.deliveryDays ?? 3);
  const rawRevisions = Number(input.revisions ?? 1);
  const rawStatus =
    typeof input.status === "string" ? input.status.trim().toUpperCase() : "PUBLISHED";
  const thumbnailUrl =
    typeof input.thumbnailUrl === "string" && input.thumbnailUrl.trim()
      ? input.thumbnailUrl.trim()
      : null;

  if (title.length < 5 || title.length > 120) {
    return { ok: false, error: "Judul jasa harus antara 5 hingga 120 karakter." };
  }

  if (description.length < 15 || description.length > 2000) {
    return { ok: false, error: "Deskripsi jasa minimal 15 karakter (maksimal 2000 karakter)." };
  }

  if (additionalInfo && additionalInfo.length > 500) {
    return { ok: false, error: "Informasi tambahan maksimal 500 karakter." };
  }

  if (!categoryId) {
    return { ok: false, error: "Kategori jasa wajib dipilih." };
  }

  if (!Number.isInteger(rawPrice) || rawPrice < 5000 || rawPrice > 50000000) {
    return {
      ok: false,
      error: "Harga jasa harus bilangan bulat positif antara Rp5.000 hingga Rp50.000.000."
    };
  }

  if (!Number.isInteger(rawDays) || rawDays < 1 || rawDays > 60) {
    return { ok: false, error: "Estimasi pengerjaan harus antara 1 hingga 60 hari." };
  }

  if (!Number.isInteger(rawRevisions) || rawRevisions < 0 || rawRevisions > 20) {
    return { ok: false, error: "Jumlah revisi harus antara 0 hingga 20 kali." };
  }

  if (!GIG_STATUSES.includes(rawStatus as GigStatus)) {
    return { ok: false, error: "Status publikasi jasa tidak valid." };
  }

  if (thumbnailUrl) {
    const validLocal = isValidLocalUploadUrl(thumbnailUrl);
    const validHttps = thumbnailUrl.startsWith("https://") && isSafeExternalUrl(thumbnailUrl);
    if (!validLocal && !validHttps) {
      return { ok: false, error: "URL thumbnail jasa tidak valid." };
    }
  }

  const status = rawStatus as GigStatus;

  return {
    ok: true,
    data: {
      title,
      description,
      additionalInfo,
      price: rawPrice,
      deliveryDays: rawDays,
      revisions: rawRevisions,
      categoryId,
      thumbnailUrl,
      status,
      isActive: status === "PUBLISHED"
    }
  };
}

export function validateProfileInput(body: unknown):
  | {
      ok: true;
      data: {
        name: string;
        email: string;
        studentId: string | null;
        faculty: string | null;
        major: string | null;
        bio: string | null;
        phone: string | null;
        avatar: string | null;
      };
    }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Data profil tidak valid." };
  }

  const input = body as Record<string, unknown>;
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const email = typeof input.email === "string" ? normalizeEmail(input.email) : "";
  const studentId =
    typeof input.studentId === "string" && input.studentId.trim()
      ? input.studentId.trim()
      : null;
  const faculty =
    typeof input.faculty === "string" && input.faculty.trim()
      ? input.faculty.trim()
      : null;
  const major =
    typeof input.major === "string" && input.major.trim()
      ? input.major.trim()
      : null;
  const bio =
    typeof input.bio === "string" && input.bio.trim() ? input.bio.trim() : null;
  const phone =
    typeof input.phone === "string" && input.phone.trim() ? input.phone.trim() : null;
  const avatar =
    typeof input.avatar === "string" && input.avatar.trim() ? input.avatar.trim() : null;

  if (name.length < 3 || name.length > 80) {
    return { ok: false, error: "Nama lengkap harus antara 3 hingga 80 karakter." };
  }

  if (!isAllowedStudentEmail(email)) {
    return {
      ok: false,
      error: `Email harus menggunakan domain simulasi ${ALLOWED_STUDENT_DOMAINS.join(" atau ")}.`
    };
  }

  if (studentId && studentId.length > 30) {
    return { ok: false, error: "NIM maksimal 30 karakter." };
  }

  if (faculty && faculty.length > 80) {
    return { ok: false, error: "Nama fakultas maksimal 80 karakter." };
  }

  if (major && major.length > 80) {
    return { ok: false, error: "Nama program studi maksimal 80 karakter." };
  }

  if (bio && bio.length > 500) {
    return { ok: false, error: "Bio maksimal 500 karakter." };
  }

  if (phone && !/^[0-9+\-\s]{8,20}$/.test(phone)) {
    return { ok: false, error: "Format nomor kontak tidak valid (8–20 digit)." };
  }

  if (avatar && !isValidLocalUploadUrl(avatar)) {
    return { ok: false, error: "Path foto profil tidak valid." };
  }

  return {
    ok: true,
    data: { name, email, studentId, faculty, major, bio, phone, avatar }
  };
}

export function validatePasswordChangeInput(body: unknown):
  | { ok: true; data: { currentPassword: string; newPassword: string } }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Data password tidak valid." };
  }
  const input = body as Record<string, unknown>;
  const currentPassword =
    typeof input.currentPassword === "string" ? input.currentPassword : "";
  const newPassword =
    typeof input.newPassword === "string" ? input.newPassword : "";

  if (!currentPassword) {
    return { ok: false, error: "Password lama wajib diisi." };
  }

  if (newPassword.length < 6 || newPassword.length > 100) {
    return { ok: false, error: "Password baru minimal 6 karakter." };
  }

  if (currentPassword === newPassword) {
    return { ok: false, error: "Password baru tidak boleh sama dengan password lama." };
  }

  return { ok: true, data: { currentPassword, newPassword } };
}

export function validateOrderCreateInput(body: unknown):
  | { ok: true; data: { gigId: string; brief: string; notes: string | null } }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Data pesanan tidak valid." };
  }
  const input = body as Record<string, unknown>;
  const gigId = typeof input.gigId === "string" ? input.gigId.trim() : "";
  const brief = typeof input.brief === "string" ? input.brief.trim() : "";
  const notes =
    typeof input.notes === "string" && input.notes.trim()
      ? input.notes.trim()
      : null;

  if (!gigId) {
    return { ok: false, error: "Jasa tidak ditemukan." };
  }

  if (brief.length < 10 || brief.length > 1500) {
    return { ok: false, error: "Brief pekerjaan minimal 10 karakter (maksimal 1500 karakter)." };
  }

  if (notes && notes.length > 1000) {
    return { ok: false, error: "Catatan tambahan maksimal 1000 karakter." };
  }

  return { ok: true, data: { gigId, brief, notes } };
}

export function validateDeliveryUrl(rawUrl: unknown):
  | { ok: true; url: string | null }
  | { ok: false; error: string } {
  if (rawUrl === undefined || rawUrl === null || rawUrl === "") {
    return { ok: true, url: null };
  }
  if (typeof rawUrl !== "string") {
    return { ok: false, error: "Tautan hasil pekerjaan tidak valid." };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: true, url: null };
  }
  if (!isSafeExternalUrl(trimmed)) {
    return {
      ok: false,
      error: "Tautan hasil pekerjaan harus berupa URL http:// atau https:// yang valid."
    };
  }
  return { ok: true, url: trimmed };
}

export function validateReviewInput(body: unknown):
  | { ok: true; data: { rating: number; comment: string } }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Data ulasan tidak valid." };
  }
  const input = body as Record<string, unknown>;
  const rating = Number(input.rating);
  const comment = typeof input.comment === "string" ? input.comment.trim() : "";

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: "Rating harus berupa angka 1 sampai 5." };
  }

  if (comment.length < 5 || comment.length > 1000) {
    return { ok: false, error: "Ulasan minimal 5 karakter (maksimal 1000 karakter)." };
  }

  return { ok: true, data: { rating, comment } };
}

export function validateVerificationInput(body: unknown):
  | {
      ok: true;
      data: { studentId: string; faculty: string; major: string; documentNote: string };
    }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Data pengajuan verifikasi tidak valid." };
  }
  const input = body as Record<string, unknown>;
  const studentId = typeof input.studentId === "string" ? input.studentId.trim() : "";
  const faculty = typeof input.faculty === "string" ? input.faculty.trim() : "";
  const major = typeof input.major === "string" ? input.major.trim() : "";
  const documentNote =
    typeof input.documentNote === "string" ? input.documentNote.trim() : "";

  if (studentId.length < 5 || studentId.length > 30) {
    return { ok: false, error: "NIM wajib diisi (5–30 karakter)." };
  }
  if (faculty.length < 3 || faculty.length > 80) {
    return { ok: false, error: "Fakultas wajib diisi." };
  }
  if (major.length < 3 || major.length > 80) {
    return { ok: false, error: "Program studi wajib diisi." };
  }
  if (documentNote.length < 10 || documentNote.length > 500) {
    return {
      ok: false,
      error: "Keterangan pengajuan / nomor KTM simulasi minimal 10 karakter."
    };
  }

  return { ok: true, data: { studentId, faculty, major, documentNote } };
}

export function validateMessageInput(body: unknown):
  | { ok: true; data: { content: string } }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Data pesan tidak valid." };
  }
  const input = body as Record<string, unknown>;
  const content = typeof input.content === "string" ? input.content.trim() : "";

  if (content.length < 1 || content.length > 2000) {
    return {
      ok: false,
      error: "Isi pesan wajib diisi (maksimal 2000 karakter)."
    };
  }

  return { ok: true, data: { content } };
}

export function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  return base || "jasa-mahasiswa";
}
