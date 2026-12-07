import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/activity";
import { validateMessageInput } from "@/lib/validation";

const PARTICIPANT_SELECT = {
  id: true,
  name: true,
  avatar: true,
  faculty: true,
  major: true,
  verificationStatus: true
} as const;

export async function GET(
  _request: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Anda belum login." }, { status: 401 });
    }

    const conversation = await prisma.conversation.findUnique({
      where: { id: context.params.id },
      include: {
        gig: {
          select: { id: true, title: true, price: true, thumbnailUrl: true }
        },
        buyer: { select: PARTICIPANT_SELECT },
        seller: { select: PARTICIPANT_SELECT }
      }
    });

    if (
      !conversation ||
      (conversation.buyerId !== user.id && conversation.sellerId !== user.id)
    ) {
      return NextResponse.json(
        { error: "Percakapan tidak ditemukan." },
        { status: 404 }
      );
    }

    // Mark incoming messages as read
    await prisma.message.updateMany({
      where: {
        conversationId: conversation.id,
        senderId: { not: user.id },
        isRead: false
      },
      data: { isRead: true }
    });

    const messages = await prisma.message.findMany({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: "asc" },
      include: {
        sender: { select: { id: true, name: true, avatar: true } }
      }
    });

    return NextResponse.json(
      {
        conversation: {
          ...conversation,
          createdAt: conversation.createdAt.toISOString(),
          updatedAt: conversation.updatedAt.toISOString()
        },
        messages: messages.map((m) => ({
          id: m.id,
          conversationId: m.conversationId,
          senderId: m.senderId,
          content: m.content,
          isRead: m.isRead,
          createdAt: m.createdAt.toISOString(),
          sender: m.sender
        }))
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Conversation messages GET error:", error);
    return NextResponse.json(
      { error: "Gagal memuat pesan percakapan." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Anda belum login." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const validated = validateMessageInput(body);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const conversation = await prisma.conversation.findUnique({
      where: { id: context.params.id },
      select: { id: true, buyerId: true, sellerId: true }
    });

    if (
      !conversation ||
      (conversation.buyerId !== user.id && conversation.sellerId !== user.id)
    ) {
      return NextResponse.json(
        { error: "Percakapan tidak ditemukan." },
        { status: 404 }
      );
    }

    const recipientId =
      conversation.buyerId === user.id ? conversation.sellerId : conversation.buyerId;
    const content = validated.data.content;
    const preview = content.length > 80 ? `${content.slice(0, 77)}...` : content;

    const createdMessage = await prisma.$transaction(async (tx) => {
      const msg = await tx.message.create({
        data: {
          conversationId: conversation.id,
          senderId: user.id,
          content
        },
        include: {
          sender: { select: { id: true, name: true, avatar: true } }
        }
      });

      await tx.conversation.update({
        where: { id: conversation.id },
        data: { updatedAt: new Date() }
      });

      await createNotification(tx, {
        userId: recipientId,
        title: "Pesan Baru",
        message: `${user.name}: "${preview}"`,
        type: "NEW_MESSAGE",
        link: `/dashboard/messages?chat=${conversation.id}`
      });

      return msg;
    });

    return NextResponse.json(
      {
        message: {
          id: createdMessage.id,
          conversationId: createdMessage.conversationId,
          senderId: createdMessage.senderId,
          content: createdMessage.content,
          isRead: createdMessage.isRead,
          createdAt: createdMessage.createdAt.toISOString(),
          sender: createdMessage.sender
        }
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Conversation messages POST error:", error);
    return NextResponse.json(
      { error: "Gagal mengirim pesan." },
      { status: 500 }
    );
  }
}
