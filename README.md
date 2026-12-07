# GigsKampus

**GigsKampus** adalah aplikasi web full-stack prototype marketplace jasa antar-mahasiswa di lingkungan **UIN Sunan Gunung Djati Bandung** yang mempertemukan keterampilan mahasiswa dengan kebutuhan layanan di kampus.

Dibangun menggunakan **Next.js 14 (App Router)**, **React 18**, **TypeScript**, **Tailwind CSS**, **Prisma ORM**, dan **SQLite**.

---

## Fitur Utama

### Halaman Publik
- **Beranda (`/`)**: Hero interaktif dengan kolom pencarian jasa, chip kategori populer dari database, statistik live marketplace, daftar jasa mahasiswa terbaru (lengkap dengan rating dan badge terverifikasi), serta panduan alur kerja.
- **Katalog Jasa (`/gigs`)**:
  - Pencarian lintas judul, deskripsi, kategori, dan nama penyedia; filter kategori cepat, rentang harga (`minPrice`/`maxPrice`), pengurutan (`Terbaru`, `Termurah`, `Termahal`), serta paginasi.
  - Bagi pengguna yang sudah login, tersedia tab **Jasa Mahasiswa Lain** dan **Jasa Saya** (termasuk filter status).
- **Detail Jasa (`/gigs/[id]`)**: Informasi layanan, harga, estimasi pengerjaan, kuota revisi, rating rata-rata, daftar ulasan mahasiswa, profil penyedia jasa, formulir pemesanan, dan tombol **Tanya Penjual**.
- **Login (`/login`)**: Autentikasi dengan dukungan redirect aman (`?next=...`) serta kartu isi cepat untuk 3 akun demo. Pendaftaran publik dinonaktifkan (`/register` diarahkan ke `/login`, `POST /api/auth/register` mengembalikan `403`).
- **Halaman 404 & Error Boundary**: Halaman `not-found.tsx`, `error.tsx`, dan skeleton `dashboard/loading.tsx`.

### Dashboard Mahasiswa & Admin (`/dashboard`)
- **Ringkasan Dashboard (`/dashboard`)**: 4 kartu statistik (Pesanan Aktif, Jasa Saya, Notifikasi & Pesan belum dibaca, dan Pendapatan Selesai), pesanan terbaru, jasa saya, timeline aktivitas terbaru, banner pemeriksaan verifikasi untuk admin, dan status mahasiswa.
- **Manajemen Jasa (`/dashboard/gigs`, `/dashboard/gigs/new`, `/dashboard/gigs/[id]/edit`)**:
  - Buat, ubah (termasuk field opsional *Informasi Tambahan*), cari, filter berdasarkan status (`PUBLISHED`, `DRAFT`, `INACTIVE`, `ARCHIVED`), tampilkan rating rata-rata, dan unggah thumbnail (`JPG`/`PNG`/`WEBP`, maks. 2 MB).
  - Jasa tanpa riwayat pesanan dapat dihapus permanen; jasa yang memiliki riwayat pesanan otomatis **diarsipkan** agar riwayat transaksi tetap aman dan dapat dipulihkan kembali ke Draft.
- **Manajemen Pesanan, Pembayaran & Ulasan (`/dashboard/orders`, `/dashboard/orders/[id]`, `/dashboard/orders/[id]/payment`)**:
  - Tab **Sebagai Pembeli** dan **Sebagai Penjual**, pencarian kode/judul pesanan, serta filter status lengkap.
  - Alur transaksi & pembayaran terintegrasi:
    1. Pembuatan pesanan berstatus `PENDING_PAYMENT` disertai pembuatan record `Payment`.
    2. Halaman checkout `/dashboard/orders/[id]/payment` untuk memilih metode pembayaran (`VIRTUAL_ACCOUNT`, `QRIS`, `BANK_TRANSFER`) via `POST /api/payments`.
    3. Verifikasi pembayaran server-side melalui webhook bertanda tangan HMAC-SHA256 (`POST /api/payments/webhook`) dengan idempotensi event `PAID` yang memindahkan pesanan ke `WAITING_SELLER`.
    4. Siklus pengerjaan atomik: `WAITING_SELLER`/`WAITING_CONFIRMATION` → `ACCEPTED` → `IN_PROGRESS` → `WAITING_RESULT` ↔ `REVISION_REQUESTED` → `COMPLETED`, serta `REJECTED`/`CANCELLED` dengan pembaruan status pembayaran (`REFUNDED`/`EXPIRED`).
  - Riwayat perubahan status lengkap beserta aktor, tautan hasil pekerjaan tervalidasi (`http://`/`https://`), serta ulasan rating 1–5 yang ditampilkan untuk pembeli maupun penjual.
- **Pesan Antar-Mahasiswa (`/dashboard/messages`)**:
  - Obrolan antar pembeli dan penyedia jasa terkait jasa atau pesanan menggunakan model `Conversation` & `Message`.
  - Indikator pesan belum dibaca di sidebar, read receipts otomatis saat percakapan dibuka, notifikasi `NEW_MESSAGE`, dan pembaruan berkala.
- **Pusat Notifikasi (`/dashboard/notifications`)**: Filter `Semua` / `Belum Dibaca`, tandai dibaca satuan atau semua sekaligus, navigasi langsung ke konteks terkait, dan hapus notifikasi.
- **Verifikasi Mahasiswa Internal (`/dashboard/verification`)**:
  - Mahasiswa dapat mengajukan atau mengirim ulang pengajuan verifikasi NIM/fakultas/prodi beserta keterangan KTM.
  - Akun dengan role `ADMIN` memiliki **Panel Pemeriksa Admin** untuk menyetujui atau menolak pengajuan (wajib alasan minimal 5 karakter) beserta riwayat pemeriksaan terbaru.
- **Pengaturan Profil & Password (`/dashboard/profile`)**: Ubah profil mahasiswa, unggah/hapus foto avatar, dan ganti password dengan verifikasi password lama.

### Keamanan & Validasi
- Sesi autentikasi menggunakan cookie `HttpOnly` (`gigskampus_session`) bertanda tangan **HMAC-SHA256** (`lib/session.ts`) dengan verifikasi constant-time (`crypto.timingSafeEqual`).
- `middleware.ts` melindungi seluruh rute `/dashboard/:path*` dengan redirect login aman (`?next=`) dan header anti-cache (`Cache-Control: no-store`).
- Validasi magic bytes pada unggahan gambar (`JPEG`, `PNG`, `WEBP`) serta header keamanan (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, dan CSP pada penyajian file unggahan).
- Sanitasi ketat untuk URL eksternal (`deliveryUrl`, `thumbnailUrl`), path upload lokal, dan parameter redirect `?next=` guna mencegah XSS dan open redirect.

> **Catatan:** Verifikasi mahasiswa adalah proses verifikasi internal GigsKampus (bukan integrasi resmi UIN SGD Bandung/PTIPD). Payment gateway mendukung konfigurasi provider HMAC melalui environment variables; bila belum dikonfigurasi, sistem secara eksplisit menampilkan status gateway belum dikonfigurasi dan menolak konfirmasi pembayaran sepihak.

---

## Teknologi

| Lapisan | Teknologi |
| --- | --- |
| Framework | Next.js `14.2.35` (App Router), React `18.3`, TypeScript `5.7` |
| Styling & Ikon | Tailwind CSS `3.4`, Lucide React |
| Database & ORM | SQLite + Prisma `6.19` |
| Autentikasi & Webhook | `bcryptjs` + HMAC-SHA256 (`lib/session.ts`, `lib/payment/provider.ts`) |
| Pengujian | Vitest `3.2` (unit tests) + Node.js E2E API & SSR test runner |
| Container | Docker (multi-stage `node:22-alpine`) + Docker Compose |

---

## Persyaratan

- **Node.js** 18.17+ (disarankan Node.js 20+)
- **npm**
- **Docker** & **Docker Compose** *(opsional, untuk menjalankan lewat container)*

---

## Instalasi & Menjalankan Project

1. **Salin konfigurasi environment:**

   ```bash
   cp .env.example .env
   ```

   Atau di Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

   Konfigurasi `.env`:
   ```env
   DATABASE_URL="file:./dev.db"
   AUTH_SECRET="ganti-dengan-secret-acak-minimal-32-karakter"
   PAYMENT_GATEWAY_PROVIDER=""
   PAYMENT_GATEWAY_SERVER_KEY=""
   PAYMENT_WEBHOOK_SECRET=""
   ```

2. **Install dependensi:**

   ```bash
   npm install
   ```

3. **Generate Prisma Client, jalankan migrasi, dan isi data awal (seed):**

   ```bash
   npm run db:setup
   ```

4. **Jalankan server pengembangan:**

   ```bash
   npm run dev
   ```

   Buka [http://localhost:3000](http://localhost:3000).

5. **Build & jalankan mode produksi:**

   ```bash
   npm run build
   npm start
   ```

---

## Menjalankan dengan Docker

Aplikasi ini dilengkapi konfigurasi multi-stage `Dockerfile` (`node:22-alpine`, non-root user `node`, `HEALTHCHECK` ke `/api/categories`) dan `docker-compose.yml` untuk deployment container yang siap pakai.

### 1. Menggunakan Docker Compose (Disarankan)

```bash
docker compose up -d --build
```

Untuk menghentikan container:

```bash
docker compose down
```

*(Gunakan `docker compose down -v` jika ingin sekaligus menghapus volume database dan unggahan.)*

### 2. Menggunakan Image dari GitHub Container Registry (GHCR)

```bash
docker pull ghcr.io/nurdiansyah-pratama/gigskampus:latest
docker run -d --name gigskampus-app -p 3000:3000 \
  -e AUTH_SECRET="ganti-dengan-secret-acak-minimal-32-karakter" \
  -v gigskampus_data:/app/data \
  -v gigskampus_uploads:/app/storage/uploads \
  ghcr.io/nurdiansyah-pratama/gigskampus:latest
```

### Detail Konfigurasi Container
- **Entrypoint otomatis (`docker-entrypoint.sh`)**: Saat container dimulai, skrip otomatis menjalankan `prisma migrate deploy` ke `DATABASE_URL` (`file:/app/data/gigskampus.db`), menjalankan `node prisma/seed.mjs` secara idempoten bila `SEED_ON_START=true` (atur ke `false` untuk menonaktifkan), lalu menjalankan Next.js di `0.0.0.0:3000`.
- **Penyimpanan persisten (Volumes)**:
  - `gigskampus_data` → `/app/data` (file database SQLite)
  - `gigskampus_uploads` → `/app/storage/uploads` (thumbnail jasa & foto avatar)
- **Variabel Environment opsional**: `AUTH_SECRET`, `SEED_ON_START`, `PAYMENT_GATEWAY_PROVIDER`, `PAYMENT_GATEWAY_SERVER_KEY`, `PAYMENT_WEBHOOK_SECRET`.

---

## Akun Demo (Hasil Seed)

Semua akun demo menggunakan password: **`Demo123!`**

| Nama | Email | Role | Status Verifikasi |
| --- | --- | --- | --- |
| Rafi Pratama | `rafi@mhs.uinsgd.ac.id` | `STUDENT` | `UNVERIFIED` |
| Nadia Putri | `nadia@student.gigskampus.test` | `STUDENT` | `VERIFIED` |
| Admin GigsKampus | `admin@student.gigskampus.test` | `ADMIN` | `VERIFIED` |

---

## Struktur Direktori

```text
gigskampus/
├── app/
│   ├── api/
│   │   ├── auth/                 # login, logout, me, password, register (403)
│   │   ├── categories/           # daftar kategori layanan
│   │   ├── conversations/        # daftar/buat chat & kirim/baca pesan ([id]/messages)
│   │   ├── gigs/                 # CRUD jasa & status publikasi ([id])
│   │   ├── notifications/        # daftar, tandai dibaca, hapus ([id])
│   │   ├── orders/               # buat pesanan, transisi status ([id]), ulasan ([id]/review)
│   │   ├── payments/             # pemilihan metode pembayaran & webhook HMAC (/webhook)
│   │   ├── upload/               # unggah gambar dengan validasi magic bytes
│   │   ├── uploads/[folder]/[filename]/ # penyajian file lokal aman
│   │   └── verification/         # pengajuan mahasiswa & pemeriksaan admin ([id])
│   ├── dashboard/
│   │   ├── gigs/                 # daftar jasa, tambah (/new), edit (/[id]/edit)
│   │   ├── messages/             # obrolan antar-mahasiswa
│   │   ├── notifications/        # pusat notifikasi
│   │   ├── orders/               # daftar pesanan, detail (/[id]), checkout (/[id]/payment)
│   │   ├── profile/              # pengaturan profil & ubah password
│   │   ├── verification/         # status verifikasi & panel admin
│   │   ├── layout.tsx            # layout sidebar + badge unread
│   │   ├── loading.tsx           # skeleton loading state
│   │   └── page.tsx              # ringkasan dashboard
│   ├── gigs/                     # katalog publik (/gigs) & detail jasa (/gigs/[id])
│   ├── login/                    # halaman login
│   ├── register/                 # redirect ke /login
│   ├── error.tsx                 # error boundary global
│   ├── not-found.tsx             # halaman 404 custom
│   ├── layout.tsx & page.tsx     # root layout & beranda
│   └── globals.css
├── components/                   # komponen UI & client interaktif
├── lib/
│   ├── payment/provider.ts       # abstraksi payment gateway & verifikasi signature HMAC
│   ├── activity.ts               # helper pencatatan ActivityLog & Notification
│   ├── auth.ts                   # helper getCurrentUser & SAFE_USER_SELECT
│   ├── constants.ts              # enum status, metadata badge, format Rupiah & tanggal
│   ├── prisma.ts                 # singleton PrismaClient
│   ├── session.ts                # HMAC-SHA256 session token & bcrypt helper
│   └── validation.ts             # validator input & sanitasi URL/redirect
├── prisma/
│   ├── migrations/               # 3 migrasi SQLite Prisma
│   ├── schema.prisma             # 12 model database
│   └── seed.mjs                  # data awal kategori, akun, jasa, pesanan, ulasan & chat
├── tests/
│   ├── unit/                     # unit tests Vitest (validation, session, constants)
│   └── api-e2e.mjs               # pengujian E2E API, pembayaran webhook & SSR
├── .dockerignore                 # daftar file yang dikecualikan dari build Docker
├── Dockerfile                    # multi-stage build image produksi (node:22-alpine)
├── docker-compose.yml            # orkestrasi container & volume persisten
├── docker-entrypoint.sh          # migrasi Prisma otomatis, seed opsional, & start server
├── middleware.ts                 # proteksi rute /dashboard/*
├── next.config.mjs               # konfigurasi Next.js & security headers
└── vitest.config.ts              # konfigurasi Vitest
```

---

## Skema Database (`prisma/schema.prisma`)

Database SQLite terdiri dari 12 model:
- `User`, `Category`, `Gig`
- `Order`, `Payment`, `OrderStatusHistory`, `Review`
- `Conversation`, `Message`
- `Notification`, `ActivityLog`, `VerificationRequest`

---

## Pengujian & Pemeriksaan Kualitas

| Perintah | Deskripsi |
| --- | --- |
| `npm run typecheck` | Pemeriksaan tipe TypeScript (`tsc --noEmit`) |
| `npm run lint` | Pemeriksaan linting ESLint (`next lint`) |
| `npm test` | Menjalankan seluruh unit test Vitest (`tests/unit/*.test.ts`) |
| `npm run build` | Build produksi Next.js |
| `npm run test:api` | Menjalankan 11 rangkaian uji E2E API, pembayaran webhook HMAC, & SSR terhadap database SQLite terisolasi (`prisma/test-e2e.db`; pastikan sudah menjalankan `npm run build` sebelumnya) |

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run test:api
```
