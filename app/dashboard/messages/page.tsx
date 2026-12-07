import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  MessagesClient,
  type ChatMessageItem,
  type ConversationItem
} from "@/components/MessagesClient";

const PARTICIPANT_SELECT = {
  id: true,
  name: true,
  avatar: true,
  faculty: true,
  major: true,
  verificationStatus: true
} as const;

export default async function DashboardMessagesPage({
  searchParams
}: {
  searchParams: { chat?: string };
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const rawConversations = await prisma.conversation.findMany({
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

  const requestedChatId = searchParams.chat?.trim() ?? "";
  const selectedConv =
    rawConversations.find((c) => c.id === requestedChatId) ??
    rawConversations[0] ??
    null;

  let initialMessages: ChatMessageItem[] = [];
  if (selectedConv) {
    await prisma.message.updateMany({
      where: {
        conversationId: selectedConv.id,
        senderId: { not: user.id },
        isRead: false
      },
      data: { isRead: true }
    });

    const msgs = await prisma.message.findMany({
      where: { conversationId: selectedConv.id },
      orderBy: { createdAt: "asc" },
      include: {
        sender: { select: { id: true, name: true, avatar: true } }
      }
    });

    initialMessages = msgs.map((m) => ({
      id: m.id,
      conversationId: m.conversationId,
      senderId: m.senderId,
      content: m.content,
      isRead: m.isRead,
      createdAt: m.createdAt.toISOString(),
      sender: m.sender
    }));
  }

  const serializedConversations: ConversationItem[] = rawConversations.map((c) => ({
    id: c.id,
    gigId: c.gigId,
    buyerId: c.buyerId,
    sellerId: c.sellerId,
    updatedAt: c.updatedAt.toISOString(),
    gig: c.gig,
    buyer: c.buyer,
    seller: c.seller,
    lastMessage: c.messages[0]
      ? {
          ...c.messages[0],
          createdAt: c.messages[0].createdAt.toISOString()
        }
      : null,
    unreadCount: selectedConv && c.id === selectedConv.id ? 0 : c._count.messages
  }));

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-block rounded-full bg-[#eff5ff] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[#245bd6]">
          PESAN MAHASISWA
        </span>
        <h1 className="mt-2 text-2xl font-black tracking-tight text-[#182b5b]">
          Obrolan &amp; Diskusi Jasa
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Diskusikan detail kebutuhan, revisi, atau pertanyaan langsung dengan pembeli dan penyedia jasa.
        </p>
      </div>

      <MessagesClient
        currentUserId={user.id}
        initialConversations={serializedConversations}
        initialSelectedId={selectedConv?.id ?? null}
        initialMessages={initialMessages}
      />
    </div>
  );
}
