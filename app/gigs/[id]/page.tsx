import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  Clock,
  GraduationCap,
  RefreshCw,
  Star
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { OrderCreateForm } from "@/components/OrderCreateForm";
import { StartChatButton } from "@/components/StartChatButton";
import { getCurrentUser } from "@/lib/auth";
import {
  formatDateID,
  formatRupiah,
  getInitials,
  VERIFICATION_STATUS_META
} from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function GigDetailPage({
  params
}: {
  params: { id: string };
}) {
  const [user, gig] = await Promise.all([
    getCurrentUser(),
    prisma.gig.findUnique({
      where: { id: params.id },
      include: {
        category: { select: { name: true, slug: true } },
        seller: {
          select: {
            id: true,
            name: true,
            avatar: true,
            university: true,
            faculty: true,
            major: true,
            bio: true,
            verificationStatus: true
          }
        },
        reviews: {
          orderBy: { createdAt: "desc" },
          include: { reviewer: { select: { name: true } } }
        },
        _count: {
          select: {
            orders: { where: { status: "COMPLETED" } }
          }
        }
      }
    })
  ]);

  if (!gig || (gig.status !== "PUBLISHED" && gig.sellerId !== user?.id)) {
    notFound();
  }

  const isOwner = user?.id === gig.sellerId;
  const avgRating =
    gig.reviews.length > 0
      ? (
          gig.reviews.reduce((sum, r) => sum + r.rating, 0) / gig.reviews.length
        ).toFixed(1)
      : null;
  const verifMeta = VERIFICATION_STATUS_META[gig.seller.verificationStatus];

  return (
    <div className="min-h-screen bg-[#f8faff] text-slate-900">
      <header className="sticky top-0 z-20 bg-[#101114] text-white">
        <div className="mx-auto flex h-[68px] w-[min(1160px,calc(100%-32px))] items-center justify-between gap-4">
          <BrandLogo />
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/gigs"
              className="rounded-xl px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/10 hover:text-white sm:text-sm"
            >
              Katalog Jasa
            </Link>
            <Link
              href={user ? "/dashboard" : `/login?next=${encodeURIComponent(`/gigs/${gig.id}`)}`}
              className="rounded-xl bg-[#2862dc] px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#1e53c5] sm:text-sm"
            >
              {user ? "Dashboard" : "Login"}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-[min(1160px,calc(100%-32px))] py-8">
        <Link
          href="/gigs"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#245bd6] hover:underline"
        >
          <ArrowLeft size={14} />
          <span>Kembali ke Katalog Jasa</span>
        </Link>

        <div className="mt-5 grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <section className="overflow-hidden rounded-[24px] border border-slate-200/80 bg-white shadow-sm">
              {gig.thumbnailUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={gig.thumbnailUrl}
                  alt={gig.title}
                  className="h-64 w-full object-cover"
                />
              )}

              <div className="p-6 sm:p-8">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#245bd6]">
                    {gig.category.name}
                  </span>
                  {avgRating && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
                      <Star size={12} className="fill-amber-400 text-amber-400" />
                      {avgRating} ({gig.reviews.length} ulasan)
                    </span>
                  )}
                  {gig._count.orders > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                      <CheckCircle2 size={12} />
                      {gig._count.orders} pesanan selesai
                    </span>
                  )}
                  {gig.status !== "PUBLISHED" && (
                    <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold text-slate-700">
                      {gig.status} (Hanya terlihat oleh Anda)
                    </span>
                  )}
                </div>

                <h1 className="mt-4 text-2xl font-black tracking-tight text-[#182b5b] sm:text-3xl">
                  {gig.title}
                </h1>

                <div className="mt-6 border-t border-slate-100 pt-6">
                  <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-500">
                    Deskripsi Layanan
                  </h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-700">
                    {gig.description}
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-[24px] border border-slate-200/80 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-black text-[#182b5b]">
                Ulasan Mahasiswa ({gig.reviews.length})
              </h2>
              {gig.reviews.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">
                  Belum ada ulasan untuk jasa ini.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {gig.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-xl border border-slate-100 bg-slate-50 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-sm font-bold text-[#182b5b]">
                            {rev.reviewer.name}
                          </span>
                          <span className="ml-2 text-[11px] text-slate-400">
                            • {formatDateID(rev.createdAt)}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                          <Star size={14} className="fill-amber-400 text-amber-400" />
                          {rev.rating}/5
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-5 text-slate-600">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="space-y-5">
            <div className="rounded-[24px] border border-slate-200/80 bg-white p-6 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Mulai dari
              </p>
              <p className="mt-1 text-3xl font-black text-[#182b5b]">
                {formatRupiah(gig.price)}
              </p>
              <div className="mt-2 flex flex-wrap gap-3 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={15} className="text-[#2862dc]" />
                  <span>{gig.deliveryDays} hari pengerjaan</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <RefreshCw size={14} className="text-[#ff922e]" />
                  <span>{gig.revisions}x revisi</span>
                </span>
              </div>

              <div className="mt-5 rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    Penyedia Jasa
                  </p>
                  {verifMeta && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${verifMeta.className}`}
                    >
                      {verifMeta.label}
                    </span>
                  )}
                </div>

                <div className="mt-2.5 flex items-center gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-[#eff5ff] text-xs font-black text-[#245bd6] ring-1 ring-blue-100">
                    {gig.seller.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={gig.seller.avatar}
                        alt={gig.seller.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      getInitials(gig.seller.name)
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 truncate text-base font-extrabold text-[#182b5b]">
                      <span className="truncate">{gig.seller.name}</span>
                      {gig.seller.verificationStatus === "VERIFIED" && (
                        <BadgeCheck size={15} className="shrink-0 text-emerald-600" />
                      )}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-600">
                      <GraduationCap size={13} className="shrink-0 text-[#ff922e]" />
                      <span className="truncate">{gig.seller.university}</span>
                    </p>
                  </div>
                </div>

                {(gig.seller.faculty || gig.seller.major) && (
                  <p className="mt-2 text-xs text-slate-500">
                    {[gig.seller.faculty, gig.seller.major].filter(Boolean).join(" • ")}
                  </p>
                )}
                {gig.seller.bio && (
                  <p className="mt-2 text-xs leading-5 text-slate-600">{gig.seller.bio}</p>
                )}
              </div>

              <div className="mt-5 space-y-3">
                {isOwner ? (
                  <Link
                    href={`/dashboard/gigs/${gig.id}/edit`}
                    className="block w-full rounded-xl bg-[#2862dc] px-4 py-3 text-center text-sm font-extrabold text-white transition hover:bg-[#1e53c5]"
                  >
                    Edit Jasa di Dashboard
                  </Link>
                ) : user ? (
                  <>
                    <OrderCreateForm gigId={gig.id} />
                    <StartChatButton gigId={gig.id} label="Tanya Penjual Terlebih Dahulu" />
                  </>
                ) : (
                  <Link
                    href={`/login?next=${encodeURIComponent(`/gigs/${gig.id}`)}`}
                    className="block w-full rounded-xl bg-[#2862dc] px-4 py-3 text-center text-sm font-extrabold text-white transition hover:bg-[#1e53c5]"
                  >
                    Login untuk Memesan Jasa
                  </Link>
                )}
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
