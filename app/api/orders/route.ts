import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createNotification, recordActivity } from "@/lib/activity";
import { validateOrderCreateInput } from "@/lib/validation";

function generateOrderCode(): string {
  const year = new Date().getFullYear();
  const randomSuffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `GK-${year}-${randomSuffix}`;
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Anda belum login." }, { status: 401 });
    }

    const role = request.nextUrl.searchParams.get("role");
    const status = request.nextUrl.searchParams.get("status");

    const whereClause =
      role === "buyer"
        ? { buyerId: user.id }
        : role === "seller"
          ? { sellerId: user.id }
          : { OR: [{ buyerId: user.id }, { sellerId: user.id }] };

    const orders = await prisma.order.findMany({
      where: {
        ...whereClause,
        ...(status ? { status } : {})
      },
      orderBy: { createdAt: "desc" },
      include: {
        gig: { select: { id: true, title: true } },
        buyer: { select: { id: true, name: true } },
        seller: { select: { id: true, name: true } },
        payment: true
      }
    });

    return NextResponse.json({ orders }, { status: 200 });
  } catch (error) {
    console.error("Orders GET error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar pesanan." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Silakan login terlebih dahulu untuk memesan jasa." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    const validated = validateOrderCreateInput(body);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const { gigId, brief, notes } = validated.data;

    const gig = await prisma.gig.findUnique({
      where: { id: gigId },
      include: {
        seller: { select: { id: true, name: true } }
      }
    });

    if (!gig) {
      return NextResponse.json({ error: "Jasa tidak ditemukan." }, { status: 404 });
    }

    if (gig.status !== "PUBLISHED" || !gig.isActive) {
      return NextResponse.json(
        { error: "Jasa ini sedang tidak tersedia untuk dipesan." },
        { status: 400 }
      );
    }

    if (gig.sellerId === user.id) {
      return NextResponse.json(
        { error: "Anda tidak dapat memesan jasa milik Anda sendiri." },
        { status: 400 }
      );
    }

    for (let attempt = 0; attempt < 3; attempt++) {
      const orderCode = generateOrderCode();
      try {
        const order = await prisma.$transaction(async (tx) => {
          const created = await tx.order.create({
            data: {
              orderCode,
              gigId: gig.id,
              buyerId: user.id,
              sellerId: gig.sellerId,
              gigTitleSnapshot: gig.title,
              amount: gig.price,
              deliveryDaysSnapshot: gig.deliveryDays,
              maxRevisionsSnapshot: gig.revisions,
              brief,
              notes,
              paymentMethod: "VIRTUAL_ACCOUNT",
              paymentStatus: "PENDING",
              status: "PENDING_PAYMENT",
              payment: {
                create: {
                  paymentReference: `PAY-${orderCode}`,
                  amount: gig.price,
                  paymentMethod: "VIRTUAL_ACCOUNT",
                  paymentStatus: "PENDING",
                  provider: "UNCONFIGURED"
                }
              },
              statusHistory: {
                create: {
                  actorId: user.id,
                  fromStatus: null,
                  toStatus: "PENDING_PAYMENT",
                  note: "Pesanan dibuat oleh pembeli dan menunggu pembayaran."
                }
              }
            },
            include: { payment: true }
          });

          await createNotification(tx, {
            userId: gig.sellerId,
            title: "Pesanan Baru Masuk",
            message: `${user.name} memesan jasa "${gig.title}" (${orderCode}).`,
            type: "ORDER_NEW",
            link: `/dashboard/orders/${created.id}`
          });

          await recordActivity(tx, {
            userId: user.id,
            type: "ORDER_CREATED",
            description: `Membuat pesanan ${orderCode} untuk jasa "${gig.title}".`,
            link: `/dashboard/orders/${created.id}`
          });

          return created;
        });

        return NextResponse.json({ order }, { status: 201 });
      } catch (err) {
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === "P2002" &&
          attempt < 2
        ) {
          continue;
        }
        throw err;
      }
    }

    return NextResponse.json(
      { error: "Gagal menghasilkan kode pesanan unik. Coba lagi." },
      { status: 500 }
    );
  } catch (error) {
    console.error("Order POST error:", error);
    return NextResponse.json(
      { error: "Gagal membuat pesanan." },
      { status: 500 }
    );
  }
}
