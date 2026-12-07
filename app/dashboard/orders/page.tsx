import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OrdersClient, type OrderSummary } from "@/components/OrdersClient";

export default async function DashboardOrdersPage({
  searchParams
}: {
  searchParams: { role?: string };
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const orders = await prisma.order.findMany({
    where: { OR: [{ buyerId: user.id }, { sellerId: user.id }] },
    orderBy: { createdAt: "desc" },
    include: {
      gig: { select: { title: true } },
      buyer: { select: { name: true } },
      seller: { select: { name: true } }
    }
  });

  const serialized: OrderSummary[] = orders.map((o) => ({
    id: o.id,
    orderCode: o.orderCode,
    gigTitleSnapshot: o.gigTitleSnapshot || o.gig.title,
    amount: o.amount,
    status: o.status,
    createdAt: o.createdAt.toISOString(),
    buyerId: o.buyerId,
    sellerId: o.sellerId,
    buyerName: o.buyer.name,
    sellerName: o.seller.name
  }));

  const initialRole =
    searchParams.role === "seller" || searchParams.role === "buyer"
      ? searchParams.role
      : undefined;

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-block rounded-full bg-[#eff5ff] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[#245bd6]">
          PESANAN SAYA
        </span>
        <h1 className="mt-2 text-2xl font-black tracking-tight text-[#182b5b]">
          Manajemen Pesanan
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola pesanan sebagai pembeli maupun penyedia jasa secara terintegrasi.
        </p>
      </div>

      <OrdersClient
        currentUserId={user.id}
        orders={serialized}
        initialRole={initialRole}
      />
    </div>
  );
}
