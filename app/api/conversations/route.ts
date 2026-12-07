import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/activity";

const PARTICIPANT_SELECT = {
  id: true,
  name: true,
  avatar: true,
  faculty: true,
  major: true,
  verificationStatus: true
} as const;

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Anda belum login." }, { status: 401 });
    }

    const conversations = await prisma.conversation.findMany({
      where: {
        OR: [{ buyerId: user.id }, { sellerId: user.id }]
      },
      orderBy: { updatedAt: "desc" },
      include: {
        gig: {
          select: { id: true, title: true, price: true, thumbnailUrl: true }
        },
        buyer: { select: PARTICIPANT_SELECT },
        seller: { select: PARTICIPANT_SELECT },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            id: true,
            content: true,
            senderId: true,
            isRead: true,
            createdAt: true
          }
        },
        _count: {
          select: {
            messages: {
              where: {
                senderId: { not: user.id },
                isRead: false
              }
            }
          }
        }
      }
    });

    const formatted = conversations.map((conv) => ({
      id: conv.id,
      gigId: conv.gigId,
      buyerId: conv.buyerId,
      sellerId: conv.sellerId,
      createdAt: conv.createdAt.toISOString(),
      updatedAt: conv.updatedAt.toISOString(),
      gig: conv.gig,
      buyer: conv.buyer,
      seller: conv.seller,
      lastMessage: conv.messages[0]
        ? {
            ...conv.messages[0],
            createdAt: conv.messages[0].createdAt.toISOString()
          }
        : null,
      unreadCount: conv._count.messages
    }));

    return NextResponse.json({ conversations: formatted }, { status: 200 });
  } catch (error) {
    console.error("Conversations GET error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar percakapan." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Silakan login terlebih dahulu untuk mengirim pesan." },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Data percakapan tidak valid." }, { status: 400 });
    }

    const rawOrderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
    const rawGigId = typeof body.gigId === "string" ? body.gigId.trim() : "";
    const rawInitialMessage =
      typeof body.initialMessage === "string" ? body.initialMessage.trim() : "";

    if (rawInitialMessage.length > 2000) {
      return NextResponse.json(
        { error: "Isi pesan maksimal 2000 karakter." },
        { status: 400 }
      );
    }

    let gigId: string;
    let buyerId: string;
    let sellerId: string;

    if (rawOrderId) {
      const order = await prisma.order.findUnique({
        where: { id: rawOrderId },
        select: { id: true, gigId: true, buyerId: true, sellerId: true }
      });

      if (!order || (order.buyerId !== user.id && order.sellerId !== user.id)) {
        return NextResponse.json(
          { error: "Pesanan tidak ditemukan atau tidak memiliki akses." },
          { status: 404 }
        );
      }

      gigId = order.gigId;
      buyerId = order.buyerId;
      sellerId = order.sellerId;
    } else if (rawGigId) {
      const gig = await prisma.gig.findUnique({
        where: { id: rawGigId },
        select: { id: true, sellerId: true, status: true, isActive: true }
      });

      if (!gig || gig.status !== "PUBLISHED" || !gig.isActive) {
        return NextResponse.json(
          { error: "Jasa tidak ditemukan atau sedang tidak tersedia." },
          { status: 404 }
        );
      }

      if (gig.sellerId === user.id) {
        return NextResponse.json(
          { error: "Anda tidak dapat memulai percakapan dengan jasa milik sendiri." },
          { status: 400 }
        );
      }

      gigId = gig.id;
      buyerId = user.id;
      sellerId = gig.sellerId;
    } else {
      return NextResponse.json(
        { error: "Pilih jasa atau pesanan untuk memulai percakapan." },
        { status: 400 }
      );
    }

    let created = false;
    let conversation = await prisma.conversation.findFirst({
      where: { gigId, buyerId, sellerId },
      include: {
        gig: { select: { id: true, title: true, price: true, thumbnailUrl: true } },
        buyer: { select: PARTICIPANT_SELECT },
        seller: { select: PARTICIPANT_SELECT }
      }
    });

    if (!conversation) {
      try {
        conversation = await prisma.conversation.create({
          data: { gigId, buyerId, sellerId },
          include: {
            gig: { select: { id: true, title: true, price: true, thumbnailUrl: true } },
            buyer: { select: PARTICIPANT_SELECT },
            seller: { select: PARTICIPANT_SELECT }
          }
        });
        created = true;
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
          conversation = await prisma.conversation.findFirst({
            where: { gigId, buyerId, sellerId },
            include: {
              gig: { select: { id: true, title: true, price: true, thumbnailUrl: true } },
              buyer: { select: PARTICIPANT_SELECT },
              seller: { select: PARTICIPANT_SELECT }
            }
          });
        } else {
          throw err;
        }
      }
    }

    if (!conversation) {
      return NextResponse.json(
        { error: "Gagal membuka percakapan." },
        { status: 500 }
      );
    }

    if (rawInitialMessage) {
      const recipientId = user.id === buyerId ? sellerId : buyerId;
      const preview =
        rawInitialMessage.length > 80
          ? `${rawInitialMessage.slice(0, 77)}...`
          : rawInitialMessage;

      await prisma.$transaction(async (tx) => {
        await tx.message.create({
          data: {
            conversationId: conversation!.id,
            senderId: user.id,
            content: rawInitialMessage
          }
        });

        await tx.conversation.update({
          where: { id: conversation!.id },
          data: { updatedAt: new Date() }
        });

        await createNotification(tx, {
          userId: recipientId,
          title: "Pesan Baru",
          message: `${user.name}: "${preview}"`,
          type: "NEW_MESSAGE",
          link: `/dashboard/messages?chat=${conversation!.id}`
        });
      });
    }

    return NextResponse.json(
      { conversation },
      { status: created ? 201 : 200 }
    );
  } catch (error) {
    console.error("Conversations POST error:", error);
    return NextResponse.json(
      { error: "Gagal memulai percakapan." },
      { status: 500 }
    );
  }
}
