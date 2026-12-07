import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Edit3,
  Image as ImageIcon,
  PlusCircle,
  UserCheck
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  ACTIVE_ORDER_STATUSES,
  formatDateID,
  formatDateTimeID,
  formatRupiah,
  getInitials,
  GIG_STATUS_META,
  ORDER_STATUS_META,
  VERIFICATION_STATUS_META,
  type GigStatus
} from "@/lib/constants";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [
    myGigs,
    activeOrdersCount,
    recentOrders,
    unreadNotifCount,
    unreadMsgCount,
    completedSellerStats,
    pendingVerifications,
    activities
  ] = await Promise.all([
    prisma.gig.findMany({
      where: { sellerId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        category: { select: { name: true } },
        _count: { select: { orders: true } }
      }
    }),
    prisma.order.count({
      where: {
        OR: [{ buyerId: user.id }, { sellerId: user.id }],
        status: { in: ACTIVE_ORDER_STATUSES }
      }
    }),
    prisma.order.findMany({
      where: { OR: [{ buyerId: user.id }, { sellerId: user.id }] },
      orderBy: { createdAt: "desc" },
      take: 4,
      include: {
        gig: { select: { title: true } },
        buyer: { select: { name: true } },
        seller: { select: { name: true } }
      }
    }),
    prisma.notification.count({
      where: { userId: user.id, isRead: false }
    }),
    prisma.message.count({
      where: {
        senderId: { not: user.id },
        isRead: false,
        conversation: {
          OR: [{ buyerId: user.id }, { sellerId: user.id }]
        }
      }
    }),
    prisma.order.aggregate({
      where: { sellerId: user.id, status: "COMPLETED" },
      _sum: { amount: true },
      _count: { _all: true }
    }),
    user.role === "ADMIN"
      ? prisma.verificationRequest.count({ where: { status: "PENDING" } })
      : Promise.resolve(0),
    prisma.activityLog.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 5
    })
  ]);

  const publishedCount = myGigs.filter((g) => g.status === "PUBLISHED").length;
  const draftCount = myGigs.filter((g) => g.status === "DRAFT").length;
  const inactiveCount = myGigs.filter((g) => g.status === "INACTIVE").length;
  const completedRevenue = completedSellerStats._sum.amount ?? 0;
  const completedSellerCount = completedSellerStats._count._all;
  const firstName = user.name.trim().split(/\s+/)[0];
  const verifMeta = VERIFICATION_STATUS_META[user.verificationStatus] ?? {
    label: user.verificationStatus,
    className: "bg-slate-100 text-slate-700"
  };

  return (
    <div className="space-y-6">
      {/* Header Ringkas */}
      <header className="flex items-start justify-between gap-4">
        <div>
          <span className="inline-block rounded-full bg-[#eff5ff] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[#245bd6]">
            {user.role === "ADMIN" ? "ADMIN DASHBOARD" : "USER DASHBOARD"}
          </span>
          <h1 className="mt-2.5 text-2xl font-black tracking-tight text-[#182b5b] sm:text-[28px]">
            Halo, {firstName}!
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Ringkasan aktivitas akunmu di {user.university}.
          </p>
        </div>

        <Link
          href="/dashboard/profile"
          title="Pengaturan Profil"
          className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-[#eff5ff] text-sm font-black text-[#245bd6] ring-1 ring-blue-100 transition hover:bg-blue-100"
        >
          {user.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatar} alt={user.name} className="h-full w-full object-cover" />
          ) : (
            getInitials(user.name)
          )}
        </Link>
      </header>

      {/* Admin Verification Alert */}
      {user.role === "ADMIN" && pendingVerifications > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-amber-200 bg-amber-50/80 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
              <UserCheck size={19} />
            </span>
            <div>
              <p className="text-sm font-extrabold text-amber-950">
                {pendingVerifications} pengajuan verifikasi mahasiswa menunggu pemeriksaan
              </p>
              <p className="text-xs text-amber-800">
                Tinjau dan setujui/tolak pengajuan melalui Panel Pemeriksa Admin.
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/verification"
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-amber-700"
          >
            <span>Tinjau Sekarang</span>
            <ArrowRight size={14} />
          </Link>
        </section>
      )}

      {/* 4 Kartu Statistik Utama */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[20px] border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Pesanan Aktif</p>
          <p className="mt-3 text-3xl font-black text-[#182b5b]">{activeOrdersCount}</p>
          <div className="mt-4">
            <Link
              href="/dashboard/orders"
              className="inline-block rounded-full bg-[#eff5ff] px-3 py-1 text-[11px] font-bold text-[#245bd6] transition hover:bg-blue-100"
            >
              Kelola Pesanan
            </Link>
          </div>
        </div>

        <div className="rounded-[20px] border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Jasa Saya</p>
          <p className="mt-3 text-3xl font-black text-[#182b5b]">{myGigs.length}</p>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/dashboard/gigs"
              className="inline-block rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold text-[#ff922e] transition hover:bg-amber-100"
            >
              Layanan
            </Link>
            <span className="text-[11px] text-slate-400">
              {publishedCount} Pub • {draftCount} Draft • {inactiveCount} Nonaktif
            </span>
          </div>
        </div>

        <div className="rounded-[20px] border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Notifikasi &amp; Pesan</p>
          <p className="mt-3 text-3xl font-black text-[#182b5b]">
            {unreadNotifCount + unreadMsgCount}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Link
              href="/dashboard/notifications"
              className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-100"
            >
              {unreadNotifCount} Notif
            </Link>
            <Link
              href="/dashboard/messages"
              className="inline-block rounded-full bg-blue-50 px-3 py-1 text-[11px] font-bold text-[#245bd6] transition hover:bg-blue-100"
            >
              {unreadMsgCount} Pesan
            </Link>
          </div>
        </div>

        <div className="rounded-[20px] border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Pendapatan Selesai</p>
          <p className="mt-3 truncate text-2xl font-black text-[#182b5b]">
            {formatRupiah(completedRevenue)}
          </p>
          <div className="mt-4 flex items-center justify-between gap-2">
            <Link
              href="/dashboard/orders?role=seller"
              className="inline-block rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-100"
            >
              Penjualan
            </Link>
            <span className="text-[11px] text-slate-400">
              {completedSellerCount} selesai
            </span>
          </div>
        </div>
      </section>

      {/* Konten Utama 2 Kolom */}
      <section className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* Pesanan Terbaru */}
          <div className="rounded-[20px] border border-slate-200/80 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-[#182b5b]">Pesanan Terbaru</h2>
              <Link
                href="/dashboard/orders"
                className="text-xs font-bold text-[#2862dc] hover:underline"
              >
                Lihat Semua
              </Link>
            </div>

            {recentOrders.length === 0 ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs text-slate-600">
                  Belum ada pesanan. Jelajahi katalog jasa untuk mulai memesan.
                </p>
                <Link
                  href="/gigs"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2862dc] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1e53c5]"
                >
                  <span>Jelajah Jasa</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {recentOrders.map((order) => {
                  const statusInfo = ORDER_STATUS_META[order.status] ?? {
                    label: order.status,
                    className: "bg-slate-100 text-slate-700"
                  };
                  const counterparty =
                    order.buyerId === user.id
                      ? `Penjual: ${order.seller.name}`
                      : `Pembeli: ${order.buyer.name}`;

                  return (
                    <Link
                      key={order.id}
                      href={`/dashboard/orders/${order.id}`}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 transition hover:bg-slate-50/70 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#182b5b]">
                          {order.gigTitleSnapshot || order.gig.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {order.orderCode} • {counterparty} • {formatDateID(order.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-extrabold text-[#182b5b]">
                          {formatRupiah(order.amount)}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusInfo.className}`}
                        >
                          {statusInfo.label}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Jasa Saya */}
          <div className="rounded-[20px] border border-slate-200/80 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-black text-[#182b5b]">Jasa Saya</h2>
              <div className="flex items-center gap-3">
                <Link
                  href="/dashboard/gigs/new"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#2862dc] hover:underline"
                >
                  <PlusCircle size={14} />
                  <span>Tambah Jasa</span>
                </Link>
                <Link
                  href="/dashboard/gigs"
                  className="text-xs font-bold text-slate-500 hover:text-[#182b5b]"
                >
                  Kelola Semua
                </Link>
              </div>
            </div>

            {myGigs.length === 0 ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs text-slate-600">Belum ada jasa yang dibuat.</p>
                <Link
                  href="/dashboard/gigs/new"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2862dc] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1e53c5]"
                >
                  <PlusCircle size={14} />
                  <span>Tambah Jasa</span>
                </Link>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {myGigs.slice(0, 3).map((gig) => {
                  const statusMeta = GIG_STATUS_META[gig.status as GigStatus] ?? {
                    label: gig.status,
                    className: "bg-slate-100 text-slate-600"
                  };
                  return (
                    <div
                      key={gig.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div className="grid h-10 w-12 shrink-0 place-items-center overflow-hidden rounded-lg border border-slate-200 bg-white text-slate-400">
                          {gig.thumbnailUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={gig.thumbnailUrl}
                              alt={gig.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <ImageIcon size={15} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link
                            href={`/gigs/${gig.id}`}
                            className="block truncate text-sm font-bold text-[#182b5b] hover:text-[#2862dc]"
                          >
                            {gig.title}
                          </Link>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2">
                            <span className="text-xs font-extrabold text-slate-700">
                              {formatRupiah(gig.price)}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusMeta.className}`}
                            >
                              {statusMeta.label}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              • {gig._count.orders} pesanan
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/dashboard/gigs/${gig.id}/edit`}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-[#245bd6] hover:bg-blue-100"
                        >
                          <Edit3 size={12} />
                          <span>Edit</span>
                        </Link>
                        <Link
                          href="/dashboard/gigs"
                          className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:border-blue-300 hover:text-[#245bd6]"
                        >
                          Kelola
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Aktivitas Terbaru (Timeline) */}
        <div className="rounded-[20px] border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-black text-[#182b5b]">Aktivitas Terbaru</h2>
            <Link
              href="/dashboard/notifications"
              className="text-xs font-bold text-[#2862dc] hover:underline"
            >
              Notifikasi
            </Link>
          </div>

          {activities.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">Belum ada aktivitas tercatat.</p>
          ) : (
            <ol className="mt-4 space-y-4 border-l-2 border-slate-100 pl-4">
              {activities.map((item) => (
                <li key={item.id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-[#2862dc]" />
                  {item.link ? (
                    <Link
                      href={item.link}
                      className="text-xs font-semibold text-[#182b5b] hover:text-[#2862dc]"
                    >
                      {item.description}
                    </Link>
                  ) : (
                    <p className="text-xs font-semibold text-[#182b5b]">{item.description}</p>
                  )}
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {formatDateTimeID(item.createdAt)}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      {/* Status Mahasiswa */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-slate-200/80 bg-white px-6 py-4 shadow-sm">
        <div>
          <h2 className="text-sm font-black text-[#182b5b]">Status Mahasiswa</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            <span
              className={`mr-2 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${verifMeta.className}`}
            >
              {verifMeta.label}
            </span>
            {[user.faculty, user.major, user.studentId ? `NIM ${user.studentId}` : null]
              .filter(Boolean)
              .join(" • ") || user.email}
          </p>
        </div>

        <Link
          href="/dashboard/verification"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#182b5b] transition hover:border-blue-300 hover:bg-[#eff5ff] hover:text-[#245bd6]"
        >
          Lihat Verifikasi
        </Link>
      </section>
    </div>
  );
}
