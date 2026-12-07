import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Clock,
  GraduationCap,
  Image as ImageIcon,
  Laptop,
  MessageSquare,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Store
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { BrandLogo } from "@/components/BrandLogo";
import { formatRupiah } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [user, categories, featuredGigs, publishedGigCount, sellerCount, orderCount] =
    await Promise.all([
      getCurrentUser(),
      prisma.category.findMany({
        orderBy: { name: "asc" },
        include: {
          _count: {
            select: {
              gigs: { where: { status: "PUBLISHED", isActive: true } }
            }
          }
        }
      }),
      prisma.gig.findMany({
        where: { status: "PUBLISHED", isActive: true },
        orderBy: { createdAt: "desc" },
        take: 6,
        include: {
          category: { select: { name: true, slug: true } },
          seller: {
            select: {
              id: true,
              name: true,
              major: true,
              verificationStatus: true
            }
          },
          reviews: { select: { rating: true } }
        }
      }),
      prisma.gig.count({ where: { status: "PUBLISHED", isActive: true } }),
      prisma.user.count({
        where: { gigs: { some: { status: "PUBLISHED", isActive: true } } }
      }),
      prisma.order.count()
    ]);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#f8faff] text-slate-900">
      <header className="sticky top-0 z-20 shrink-0 bg-[#101114] text-white">
        <div className="mx-auto flex h-[68px] w-[min(1160px,calc(100%-32px))] items-center justify-between gap-4">
          <BrandLogo href="/" />
          <nav className="flex items-center gap-2 sm:gap-3" aria-label="Navigasi Utama">
            <Link
              href="/gigs"
              className="rounded-xl px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/10 hover:text-white sm:text-sm"
            >
              Katalog Jasa
            </Link>
            <Link
              href={user ? "/dashboard" : "/login"}
              className="rounded-xl bg-[#2862dc] px-5 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-blue-950/30 transition hover:-translate-y-0.5 hover:bg-[#1e53c5] focus:outline-none focus:ring-4 focus:ring-blue-300/30 sm:px-6 sm:text-sm"
            >
              {user ? "Dashboard" : "Login"}
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section
          id="beranda"
          className="mx-auto w-[min(1160px,calc(100%-32px))] pt-5 sm:pt-6"
        >
          <div className="hero-panel relative flex items-center overflow-hidden rounded-[28px] border border-blue-100/80 px-6 py-10 sm:px-10 sm:py-12 lg:min-h-[500px] lg:px-12">
            <div className="hero-decoration hero-decoration-one" />
            <div className="hero-decoration hero-decoration-two" />

            <div className="relative z-10 w-full max-w-[660px]">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3.5 py-1.5 text-[10px] font-black tracking-[.12em] text-[#245bd6] shadow-sm sm:text-xs">
                MARKETPLACE JASA MAHASISWA • UIN SGD BANDUNG
              </span>

              <h1 className="mt-5 max-w-[630px] text-[clamp(2.35rem,5vw,4.4rem)] font-black leading-[1.03] tracking-[-.055em] text-[#182b5b]">
                Skill Kamu,
                <br />
                <span className="text-[#ff922e]">Peluang</span> Tanpa Batas.
              </h1>

              <p className="mt-4 max-w-[540px] text-sm leading-7 text-slate-600 sm:text-base sm:leading-7">
                Temukan atau tawarkan jasa desain, coding, presentasi, hingga dokumentasi di
                lingkungan kampus dengan mudah, aman, dan terpercaya.
              </p>

              {/* Search Bar */}
              <form
                action="/gigs"
                method="GET"
                className="mt-6 flex flex-col gap-2.5 sm:flex-row"
              >
                <div className="relative flex-1">
                  <Search
                    size={18}
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    name="q"
                    aria-label="Cari jasa mahasiswa"
                    placeholder="Cari jasa poster, website, slide sidang, editing..."
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-sm text-slate-900 shadow-sm outline-none transition focus:border-[#2862dc] focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#2862dc] px-6 text-sm font-extrabold text-white shadow-lg shadow-blue-900/15 transition hover:bg-[#1e53c5]"
                >
                  <span>Cari Jasa</span>
                  <ArrowRight size={16} />
                </button>
              </form>

              {/* Category Chips */}
              {categories.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-500">Populer:</span>
                  {categories.map((cat) => (
                    <Link
                      key={cat.id}
                      href={`/gigs?category=${cat.slug}`}
                      className="rounded-full border border-blue-200/80 bg-white/85 px-3 py-1 text-[11px] font-bold text-[#182b5b] transition hover:border-[#2862dc] hover:bg-[#eff5ff] hover:text-[#245bd6]"
                    >
                      {cat.name}
                    </Link>
                  ))}
                </div>
              )}

              {/* CTA Links */}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href="/gigs"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#142b62] px-5 py-3 text-xs font-extrabold text-white transition hover:bg-[#182b5b]"
                >
                  <Store size={15} />
                  <span>Jelajahi Semua Jasa</span>
                </Link>
                <Link
                  href={
                    user
                      ? "/dashboard/gigs/new"
                      : "/login?next=%2Fdashboard%2Fgigs%2Fnew"
                  }
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300/90 bg-white/90 px-5 py-3 text-xs font-extrabold text-[#182b5b] transition hover:border-[#2862dc] hover:text-[#245bd6]"
                >
                  <Briefcase size={15} />
                  <span>Tawarkan Jasamu</span>
                </Link>
              </div>
            </div>

            <div
              className="hero-art absolute right-[4%] top-1/2 hidden h-[390px] w-[390px] -translate-y-1/2 items-center justify-center lg:flex"
              aria-hidden="true"
            >
              <div className="art-halo" />
              <div className="cap-illustration">
                <GraduationCap size={112} strokeWidth={1.6} />
              </div>
              <div className="laptop-illustration">
                <Laptop size={58} strokeWidth={1.5} />
              </div>
              <div className="sparkle-illustration">
                <Sparkles size={58} strokeWidth={1.7} />
              </div>
            </div>
          </div>
        </section>

        {/* Live Stats Strip */}
        <section className="mx-auto mt-6 w-[min(1160px,calc(100%-32px))]">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                Jasa Aktif
              </p>
              <p className="mt-1.5 text-2xl font-black text-[#182b5b]">
                {publishedGigCount} Layanan
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Siap dipesan di lingkungan kampus
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                Kategori Keahlian
              </p>
              <p className="mt-1.5 text-2xl font-black text-[#182b5b]">
                {categories.length} Kategori
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Desain, akademik, coding, foto/video, dokumen
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                Ekosistem Mahasiswa
              </p>
              <p className="mt-1.5 text-2xl font-black text-[#182b5b]">
                {sellerCount} Penyedia • {orderCount} Pesanan
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Transaksi transparan dengan riwayat status &amp; ulasan
              </p>
            </div>
          </div>
        </section>

        {/* Featured Gigs */}
        <section className="mx-auto mt-12 w-[min(1160px,calc(100%-32px))]">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="text-[11px] font-black uppercase tracking-widest text-[#245bd6]">
                KATALOG TERBARU
              </span>
              <h2 className="mt-1 text-2xl font-black tracking-tight text-[#182b5b]">
                Jasa Mahasiswa Pilihan
              </h2>
            </div>
            <Link
              href="/gigs"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#2862dc] hover:underline"
            >
              <span>Lihat Semua Katalog</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          {featuredGigs.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
              <p className="text-sm font-bold text-[#182b5b]">
                Belum ada jasa yang dipublikasikan.
              </p>
            </div>
          ) : (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featuredGigs.map((gig) => {
                const avgRating =
                  gig.reviews.length > 0
                    ? (
                        gig.reviews.reduce((sum, r) => sum + r.rating, 0) /
                        gig.reviews.length
                      ).toFixed(1)
                    : null;

                return (
                  <article
                    key={gig.id}
                    className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-soft"
                  >
                    <div>
                      <div className="grid h-40 w-full place-items-center bg-slate-50 text-slate-300">
                        {gig.thumbnailUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={gig.thumbnailUrl}
                            alt={gig.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ImageIcon size={32} />
                        )}
                      </div>

                      <div className="p-5 pb-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-[11px] font-bold text-[#245bd6]">
                            {gig.category.name}
                          </span>
                          {avgRating && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                              <Star size={13} className="fill-amber-400 text-amber-400" />
                              {avgRating} ({gig.reviews.length})
                            </span>
                          )}
                        </div>
                        <h3 className="mt-3 text-base font-extrabold leading-snug text-[#182b5b]">
                          <Link
                            href={`/gigs/${gig.id}`}
                            className="hover:text-[#2862dc]"
                          >
                            {gig.title}
                          </Link>
                        </h3>
                        <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-slate-600">
                          {gig.description}
                        </p>
                      </div>
                    </div>

                    <div className="p-5">
                      <div className="border-t border-slate-100 pt-4">
                        <div className="flex items-center gap-1.5 text-xs text-slate-600">
                          <GraduationCap size={14} className="shrink-0 text-[#ff922e]" />
                          <span className="truncate font-semibold text-slate-800">
                            {gig.seller.name}
                          </span>
                          {gig.seller.verificationStatus === "VERIFIED" && (
                            <BadgeCheck
                              size={14}
                              className="shrink-0 text-emerald-600"
                              aria-label="Mahasiswa Terverifikasi Simulasi"
                            />
                          )}
                          {gig.seller.major && (
                            <span className="truncate text-slate-400">
                              • {gig.seller.major}
                            </span>
                          )}
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          <div>
                            <p className="text-base font-black text-[#182b5b]">
                              {formatRupiah(gig.price)}
                            </p>
                            <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                              <Clock size={12} />
                              <span>{gig.deliveryDays} hari pengerjaan</span>
                            </p>
                          </div>
                          <Link
                            href={`/gigs/${gig.id}`}
                            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#2862dc]"
                          >
                            <span>Detail</span>
                            <ArrowRight size={13} />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* How It Works */}
        <section className="mx-auto mt-14 w-[min(1160px,calc(100%-32px))] pb-14">
          <div className="rounded-[24px] border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
            <span className="text-[11px] font-black uppercase tracking-widest text-[#245bd6]">
              ALUR LAYANAN
            </span>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-[#182b5b]">
              Cara Kerja GigsKampus
            </h2>

            <div className="mt-6 grid gap-5 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#eff5ff] text-[#245bd6]">
                  <Search size={19} />
                </span>
                <h3 className="mt-4 text-sm font-black text-[#182b5b]">
                  1. Cari &amp; Diskusikan Jasa
                </h3>
                <p className="mt-1.5 text-xs leading-6 text-slate-600">
                  Filter layanan mahasiswa berdasarkan kategori, harga, dan ulasan, lalu gunakan
                  fitur Pesan untuk membahas detail kebutuhan.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-[#ff922e]">
                  <MessageSquare size={19} />
                </span>
                <h3 className="mt-4 text-sm font-black text-[#182b5b]">
                  2. Pesan &amp; Pantau Progres
                </h3>
                <p className="mt-1.5 text-xs leading-6 text-slate-600">
                  Kirim brief pekerjaan dan pantau tiap tahap mulai dari konfirmasi, pengerjaan,
                  pengiriman hasil, hingga permintaan revisi.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                  <ShieldCheck size={19} />
                </span>
                <h3 className="mt-4 text-sm font-black text-[#182b5b]">
                  3. Setujui Hasil &amp; Beri Ulasan
                </h3>
                <p className="mt-1.5 text-xs leading-6 text-slate-600">
                  Setelah hasil sesuai harapan, selesaikan pesanan dan berikan rating untuk
                  membangun reputasi mahasiswa penyedia jasa.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex w-[min(1160px,calc(100%-32px))] flex-wrap items-center justify-between gap-4 py-6 text-xs text-slate-500">
          <p className="font-semibold text-slate-600">
            GigsKampus — Prototype Marketplace Jasa Mahasiswa UIN Sunan Gunung Djati Bandung.
          </p>
          <div className="flex items-center gap-4 font-bold">
            <Link href="/gigs" className="hover:text-[#2862dc]">
              Katalog Jasa
            </Link>
            <Link href={user ? "/dashboard" : "/login"} className="hover:text-[#2862dc]">
              {user ? "Dashboard" : "Login Simulasi"}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
