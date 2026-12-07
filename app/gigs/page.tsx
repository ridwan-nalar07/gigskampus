import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  GraduationCap,
  Image as ImageIcon,
  PlusCircle,
  Search,
  Star,
  X
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { getCurrentUser } from "@/lib/auth";
import { formatRupiah, GIG_STATUS_META, type GigStatus } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 9;

export default async function GigsCatalogPage({
  searchParams
}: {
  searchParams: {
    tab?: string;
    q?: string;
    category?: string;
    status?: string;
    minPrice?: string;
    maxPrice?: string;
    sort?: string;
    page?: string;
  };
}) {
  const user = await getCurrentUser();
  const activeTab = user && searchParams.tab === "mine" ? "mine" : "others";

  const q = searchParams.q?.trim() ?? "";
  const categorySlug = searchParams.category?.trim() ?? "";
  const statusFilter = searchParams.status?.trim().toUpperCase() ?? "";
  const minPriceNum = searchParams.minPrice ? Number(searchParams.minPrice) : undefined;
  const maxPriceNum = searchParams.maxPrice ? Number(searchParams.maxPrice) : undefined;
  const sort = searchParams.sort ?? "latest";
  const currentPage = Math.max(1, Number(searchParams.page) || 1);

  const orderBy =
    sort === "price_asc"
      ? ({ price: "asc" } as const)
      : sort === "price_desc"
        ? ({ price: "desc" } as const)
        : ({ createdAt: "desc" } as const);

  const searchFilter = q
    ? {
        OR: [
          { title: { contains: q } },
          { description: { contains: q } },
          { category: { name: { contains: q } } },
          { seller: { name: { contains: q } } }
        ]
      }
    : {};

  const whereClause =
    activeTab === "mine" && user
      ? {
          sellerId: user.id,
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(categorySlug ? { category: { slug: categorySlug } } : {}),
          ...searchFilter
        }
      : {
          status: "PUBLISHED",
          isActive: true,
          ...(user ? { sellerId: { not: user.id } } : {}),
          ...(categorySlug ? { category: { slug: categorySlug } } : {}),
          ...(minPriceNum && Number.isFinite(minPriceNum) && minPriceNum > 0
            ? { price: { gte: minPriceNum } }
            : {}),
          ...(maxPriceNum && Number.isFinite(maxPriceNum) && maxPriceNum > 0
            ? { price: { lte: maxPriceNum } }
            : {}),
          ...searchFilter
        };

  const [categories, totalCount, gigs] = await Promise.all([
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    prisma.gig.count({ where: whereClause }),
    prisma.gig.findMany({
      where: whereClause,
      orderBy,
      skip: (currentPage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        category: { select: { name: true, slug: true } },
        seller: {
          select: {
            id: true,
            name: true,
            faculty: true,
            major: true,
            verificationStatus: true
          }
        },
        reviews: { select: { rating: true } },
        _count: { select: { orders: true } }
      }
    })
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const hasActiveFilter = Boolean(
    q ||
      categorySlug ||
      statusFilter ||
      searchParams.minPrice ||
      searchParams.maxPrice ||
      sort !== "latest"
  );

  function buildPageHref(pageNum: number) {
    const params = new URLSearchParams();
    if (user) params.set("tab", activeTab);
    if (q) params.set("q", q);
    if (categorySlug) params.set("category", categorySlug);
    if (statusFilter) params.set("status", statusFilter);
    if (searchParams.minPrice) params.set("minPrice", searchParams.minPrice);
    if (searchParams.maxPrice) params.set("maxPrice", searchParams.maxPrice);
    if (sort !== "latest") params.set("sort", sort);
    params.set("page", String(pageNum));
    return `/gigs?${params.toString()}`;
  }

  function buildCategoryHref(slug?: string) {
    const params = new URLSearchParams();
    if (user && activeTab === "mine") params.set("tab", "mine");
    if (slug) params.set("category", slug);
    const qs = params.toString();
    return qs ? `/gigs?${qs}` : "/gigs";
  }

  return (
    <div className="min-h-screen bg-[#f8faff] text-slate-900">
      <header className="sticky top-0 z-20 bg-[#101114] text-white">
        <div className="mx-auto flex h-[68px] w-[min(1160px,calc(100%-32px))] items-center justify-between gap-4">
          <BrandLogo />
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="rounded-xl px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/10 hover:text-white sm:text-sm"
            >
              Beranda
            </Link>
            <Link
              href={user ? "/dashboard" : "/login"}
              className="rounded-xl bg-[#2862dc] px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#1e53c5] sm:text-sm"
            >
              {user ? "Dashboard" : "Login"}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-[min(1160px,calc(100%-32px))] py-8">
        <div className="hero-panel rounded-[24px] border border-blue-100/80 p-6 sm:p-8">
          <span className="text-[11px] font-black uppercase tracking-widest text-[#245bd6]">
            Katalog Jasa Mahasiswa UIN SGD Bandung
          </span>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-[#182b5b] sm:text-3xl">
            Jelajah Jasa Mahasiswa
          </h1>

          {user && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/gigs?tab=others"
                  className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                    activeTab === "others"
                      ? "bg-[#142b62] text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-blue-300"
                  }`}
                >
                  Jasa Mahasiswa Lain
                </Link>
                <Link
                  href="/gigs?tab=mine"
                  className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                    activeTab === "mine"
                      ? "bg-[#142b62] text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-blue-300"
                  }`}
                >
                  Jasa Saya
                </Link>
              </div>

              {activeTab === "mine" && (
                <Link
                  href="/dashboard/gigs/new"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2862dc] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#1e53c5]"
                >
                  <PlusCircle size={14} />
                  <span>Tambah Jasa Baru</span>
                </Link>
              )}
            </div>
          )}

          <form
            action="/gigs"
            method="GET"
            className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-6"
          >
            {user && <input type="hidden" name="tab" value={activeTab} />}

            <div className="relative lg:col-span-2">
              <Search
                size={18}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                name="q"
                defaultValue={q}
                placeholder="Cari jasa desain, coding, nama penyedia..."
                className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none focus:border-[#2862dc]"
              />
            </div>

            <select
              name="category"
              defaultValue={categorySlug}
              className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#2862dc]"
            >
              <option value="">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>

            {activeTab === "mine" ? (
              <select
                name="status"
                defaultValue={statusFilter}
                className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#2862dc] lg:col-span-2"
              >
                <option value="">Semua Status</option>
                <option value="PUBLISHED">Dipublikasikan</option>
                <option value="DRAFT">Draft</option>
                <option value="INACTIVE">Nonaktif</option>
                <option value="ARCHIVED">Diarsipkan</option>
              </select>
            ) : (
              <>
                <input
                  type="number"
                  name="minPrice"
                  min={0}
                  step={5000}
                  defaultValue={searchParams.minPrice ?? ""}
                  placeholder="Harga min (Rp)"
                  className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#2862dc]"
                />
                <input
                  type="number"
                  name="maxPrice"
                  min={0}
                  step={5000}
                  defaultValue={searchParams.maxPrice ?? ""}
                  placeholder="Harga maks (Rp)"
                  className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#2862dc]"
                />
              </>
            )}

            <div className="flex gap-2">
              <select
                name="sort"
                defaultValue={sort}
                className="h-11 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#2862dc]"
              >
                <option value="latest">Terbaru</option>
                <option value="price_asc">Termurah</option>
                <option value="price_desc">Termahal</option>
              </select>
              <button
                type="submit"
                className="h-11 rounded-xl bg-[#2862dc] px-4 text-sm font-bold text-white transition hover:bg-[#1e53c5]"
              >
                Cari
              </button>
            </div>
          </form>

          {/* Quick Category Pills */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Link
              href={buildCategoryHref()}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                !categorySlug
                  ? "bg-[#142b62] text-white"
                  : "border border-blue-200/80 bg-white/85 text-slate-600 hover:border-[#2862dc] hover:text-[#245bd6]"
              }`}
            >
              Semua
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={buildCategoryHref(cat.slug)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  categorySlug === cat.slug
                    ? "bg-[#2862dc] text-white"
                    : "border border-blue-200/80 bg-white/85 text-slate-600 hover:border-[#2862dc] hover:text-[#245bd6]"
                }`}
              >
                {cat.name}
              </Link>
            ))}
          </div>
        </div>

        <section className="mt-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-600">
              Menampilkan <span className="text-[#182b5b]">{totalCount}</span> jasa tersedia
              {q ? ` untuk "${q}"` : ""}
            </p>
            {hasActiveFilter && (
              <Link
                href={buildCategoryHref()}
                className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-3 py-1 text-[11px] font-bold text-slate-700 transition hover:bg-slate-300/80"
              >
                <X size={12} />
                <span>Reset Filter</span>
              </Link>
            )}
          </div>

          {gigs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
              <p className="text-base font-bold text-[#182b5b]">
                {activeTab === "mine"
                  ? "Anda belum memiliki jasa yang sesuai filter ini."
                  : "Belum ada jasa mahasiswa yang sesuai."}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {activeTab === "mine"
                  ? "Buat jasa baru agar keahlian Anda dapat ditemukan mahasiswa lain."
                  : "Coba ubah kata kunci pencarian atau filter kategori/harga."}
              </p>
              <div className="mt-4 flex justify-center gap-2">
                {activeTab === "mine" ? (
                  <Link
                    href="/dashboard/gigs/new"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2862dc] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e53c5]"
                  >
                    <PlusCircle size={14} />
                    <span>Tambah Jasa Baru</span>
                  </Link>
                ) : (
                  <Link
                    href={user ? "/gigs?tab=others" : "/gigs"}
                    className="inline-block rounded-xl bg-blue-50 px-4 py-2 text-xs font-bold text-[#245bd6] hover:bg-blue-100"
                  >
                    Reset Filter
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {gigs.map((gig) => {
                  const statusMeta = GIG_STATUS_META[gig.status as GigStatus];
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
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-[11px] font-bold text-[#245bd6]">
                                {gig.category.name}
                              </span>
                              {activeTab === "mine" && statusMeta && (
                                <span
                                  className={`inline-block rounded-full px-2.5 py-1 text-[10px] font-bold ${statusMeta.className}`}
                                >
                                  {statusMeta.label}
                                </span>
                              )}
                            </div>
                            {avgRating && (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                                <Star size={13} className="fill-amber-400 text-amber-400" />
                                {avgRating} ({gig.reviews.length})
                              </span>
                            )}
                          </div>
                          <h2 className="mt-3 text-lg font-extrabold leading-snug text-[#182b5b]">
                            <Link href={`/gigs/${gig.id}`} className="hover:text-[#2862dc]">
                              {gig.title}
                            </Link>
                          </h2>
                          <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-600">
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
                                aria-label="Mahasiswa Terverifikasi"
                              />
                            )}
                            {gig.seller.major && (
                              <span className="truncate text-slate-400">
                                • {gig.seller.major}
                              </span>
                            )}
                          </div>

                          <div className="mt-3 flex items-center justify-between gap-2">
                            <div>
                              <p className="text-base font-black text-[#182b5b]">
                                {formatRupiah(gig.price)}
                              </p>
                              <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                                <Clock size={12} />
                                <span>{gig.deliveryDays} hari</span>
                              </p>
                            </div>

                            {activeTab === "mine" ? (
                              <div className="flex items-center gap-1.5">
                                <Link
                                  href={`/dashboard/gigs/${gig.id}/edit`}
                                  className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-3 py-2 text-xs font-bold text-[#245bd6] hover:bg-blue-100"
                                >
                                  <Edit3 size={13} />
                                  <span>Edit</span>
                                </Link>
                                <Link
                                  href="/dashboard/gigs"
                                  className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-[#2862dc]"
                                >
                                  Kelola
                                </Link>
                              </div>
                            ) : (
                              <Link
                                href={`/gigs/${gig.id}`}
                                className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#2862dc]"
                              >
                                <span>Detail</span>
                                <ArrowRight size={13} />
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  {currentPage > 1 && (
                    <Link
                      href={buildPageHref(currentPage - 1)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-blue-300"
                    >
                      <ChevronLeft size={14} />
                      <span>Sebelumnya</span>
                    </Link>
                  )}
                  <span className="px-3 text-xs font-bold text-slate-500">
                    Halaman {currentPage} dari {totalPages}
                  </span>
                  {currentPage < totalPages && (
                    <Link
                      href={buildPageHref(currentPage + 1)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-blue-300"
                    >
                      <span>Berikutnya</span>
                      <ChevronRight size={14} />
                    </Link>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
