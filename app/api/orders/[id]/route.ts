import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createNotification, recordActivity } from "@/lib/activity";
import { validateDeliveryUrl } from "@/lib/validation";

type OrderAction =
  | "ACCEPT"
  | "REJECT"
  | "START_WORK"
  | "DELIVER_RESULT"
  | "REQUEST_REVISION"
  | "COMPLETE"
  | "CANCEL";

class OrderActionError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function GET(
  _request: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Anda belum login." }, { status: 401 });
    }

    const order = await prisma.order.findUnique({
      where: { id: context.params.id },
      include: {
        gig: { select: { id: true, title: true, slug: true } },
        buyer: {
          select: { id: true, name: true, email: true, faculty: true, major: true }
        },
        seller: {
          select: { id: true, name: true, email: true, faculty: true, major: true }
        },
        review: true,
        payment: true,
        statusHistory: {
          orderBy: { createdAt: "asc" },
          include: { actor: { select: { id: true, name: true } } }
        }
      }
    });

    if (!order || (order.buyerId !== user.id && order.sellerId !== user.id)) {
      return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({ order }, { status: 200 });
  } catch (error) {
    console.error("Order GET [id] error:", error);
    return NextResponse.json(
      { error: "Gagal memuat detail pesanan." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Anda belum login." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body || typeof body.action !== "string") {
      return NextResponse.json({ error: "Aksi pesanan tidak valid." }, { status: 400 });
    }

    const action = body.action as OrderAction;
    const note = typeof body.note === "string" ? body.note.trim() : "";

    if (note.length > 2000) {
      return NextResponse.json(
        { error: "Catatan maksimal 2000 karakter." },
        { status: 400 }
      );
    }

    const deliveryUrlValidation = validateDeliveryUrl(body.deliveryUrl);
    if (!deliveryUrlValidation.ok) {
      return NextResponse.json(
        { error: deliveryUrlValidation.error },
        { status: 400 }
      );
    }
    const deliveryUrl = deliveryUrlValidation.url;

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: context.params.id },
        include: {
          buyer: { select: { id: true, name: true } },
          seller: { select: { id: true, name: true } },
          payment: true
        }
      });

      if (!order) {
        throw new OrderActionError("Pesanan tidak ditemukan.", 404);
      }

      const isBuyer = order.buyerId === user.id;
      const isSeller = order.sellerId === user.id;
      if (!isBuyer && !isSeller) {
        throw new OrderActionError("Anda tidak memiliki akses ke pesanan ini.", 403);
      }

      let nextStatus = order.status;
      let historyNote = note;
      const notifTargetId = isSeller ? order.buyerId : order.sellerId;
      let notifTitle = "";
      let notifMessage = "";
      let notifType = "INFO";
      let activityType = "ORDER_UPDATED";
      let activityDesc = "";
      const updateData: Record<string, unknown> = {};
      let nextPaymentRecordStatus: string | null = null;

      const isOrderPaid =
        order.payment?.paymentStatus === "PAID" ||
        order.paymentStatus === "PAID" ||
        order.paymentStatus === "SIMULATED_PAID";

      switch (action) {
        case "ACCEPT": {
          if (!isSeller) {
            throw new OrderActionError("Hanya penjual yang dapat menerima pesanan.", 403);
          }
          if (order.status !== "WAITING_SELLER" && order.status !== "WAITING_CONFIRMATION") {
            throw new OrderActionError("Pesanan belum siap untuk diterima.", 400);
          }
          if (!isOrderPaid) {
            throw new OrderActionError(
              "Pesanan baru dapat diterima setelah pembayaran terverifikasi.",
              400
            );
          }
          nextStatus = "ACCEPTED";
          historyNote = note || "Pesanan diterima oleh penyedia jasa.";
          notifTitle = "Pesanan Diterima";
          notifMessage = `${order.seller.name} menerima pesanan ${order.orderCode}.`;
          notifType = "ORDER_ACCEPTED";
          activityType = "ORDER_ACCEPTED";
          activityDesc = `Menerima pesanan ${order.orderCode} (${order.gigTitleSnapshot}).`;
          break;
        }

        case "REJECT": {
          if (!isSeller) {
            throw new OrderActionError("Hanya penjual yang dapat menolak pesanan.", 403);
          }
          if (order.status !== "WAITING_SELLER" && order.status !== "WAITING_CONFIRMATION") {
            throw new OrderActionError("Pesanan belum siap untuk ditolak.", 400);
          }
          if (note.length < 5) {
            throw new OrderActionError("Alasan penolakan minimal 5 karakter.", 400);
          }
          nextStatus = "REJECTED";
          updateData.rejectionReason = note;
          if (isOrderPaid) {
            updateData.paymentStatus = "REFUNDED";
            nextPaymentRecordStatus = "REFUNDED";
          }
          historyNote = `Ditolak: ${note}`;
          notifTitle = "Pesanan Ditolak";
          notifMessage = `${order.seller.name} menolak pesanan ${order.orderCode}: ${note}`;
          notifType = "ORDER_REJECTED";
          activityType = "ORDER_REJECTED";
          activityDesc = `Menolak pesanan ${order.orderCode}.`;
          break;
        }

        case "START_WORK": {
          if (!isSeller) {
            throw new OrderActionError("Hanya penjual yang dapat memulai pekerjaan.", 403);
          }
          if (order.status !== "ACCEPTED" && order.status !== "REVISION_REQUESTED") {
            throw new OrderActionError("Status pesanan belum siap untuk dikerjakan.", 400);
          }
          nextStatus = "IN_PROGRESS";
          historyNote = note || "Penyedia jasa mulai mengerjakan pesanan.";
          notifTitle = "Pekerjaan Dimulai";
          notifMessage = `${order.seller.name} mulai mengerjakan pesanan ${order.orderCode}.`;
          notifType = "ORDER_STARTED";
          activityType = "ORDER_STARTED";
          activityDesc = `Memulai pengerjaan pesanan ${order.orderCode}.`;
          break;
        }

        case "DELIVER_RESULT": {
          if (!isSeller) {
            throw new OrderActionError("Hanya penjual yang dapat mengirim hasil.", 403);
          }
          if (order.status !== "IN_PROGRESS" && order.status !== "REVISION_REQUESTED") {
            throw new OrderActionError(
              "Hasil hanya dapat dikirim saat pesanan sedang dikerjakan atau direvisi.",
              400
            );
          }
          if (note.length < 5) {
            throw new OrderActionError("Catatan hasil pekerjaan minimal 5 karakter.", 400);
          }
          nextStatus = "WAITING_RESULT";
          updateData.deliveryNote = note;
          updateData.deliveryUrl = deliveryUrl;
          historyNote = `Hasil pekerjaan dikirim: ${note}`;
          notifTitle = "Hasil Pekerjaan Dikirim";
          notifMessage = `${order.seller.name} telah mengirim hasil untuk pesanan ${order.orderCode}. Silakan tinjau.`;
          notifType = "ORDER_DELIVERED";
          activityType = "ORDER_DELIVERED";
          activityDesc = `Mengirim hasil pekerjaan untuk pesanan ${order.orderCode}.`;
          break;
        }

        case "REQUEST_REVISION": {
          if (!isBuyer) {
            throw new OrderActionError("Hanya pembeli yang dapat meminta revisi.", 403);
          }
          if (order.status !== "WAITING_RESULT" && order.status !== "SUBMITTED") {
            throw new OrderActionError(
              "Revisi hanya dapat diminta setelah hasil dikirim.",
              400
            );
          }
          if (order.revisionsUsed >= order.maxRevisionsSnapshot) {
            throw new OrderActionError(
              "Batas maksimal revisi untuk pesanan ini sudah tercapai.",
              400
            );
          }
          if (note.length < 5) {
            throw new OrderActionError("Catatan permintaan revisi minimal 5 karakter.", 400);
          }
          nextStatus = "REVISION_REQUESTED";
          updateData.revisionsUsed = order.revisionsUsed + 1;
          historyNote = `Permintaan revisi #${order.revisionsUsed + 1}: ${note}`;
          notifTitle = "Permintaan Revisi";
          notifMessage = `${order.buyer.name} meminta revisi pada pesanan ${order.orderCode}: ${note}`;
          notifType = "ORDER_REVISION";
          activityType = "ORDER_REVISION";
          activityDesc = `Mengajukan revisi untuk pesanan ${order.orderCode}.`;
          break;
        }

        case "COMPLETE": {
          if (!isBuyer) {
            throw new OrderActionError("Hanya pembeli yang dapat menyelesaikan pesanan.", 403);
          }
          if (order.status !== "WAITING_RESULT" && order.status !== "SUBMITTED") {
            throw new OrderActionError(
              "Pesanan hanya dapat diselesaikan setelah hasil dikirim.",
              400
            );
          }
          nextStatus = "COMPLETED";
          historyNote = note || "Hasil pekerjaan disetujui dan pesanan selesai.";
          notifTitle = "Pesanan Selesai";
          notifMessage = `${order.buyer.name} menyetujui hasil dan menyelesaikan pesanan ${order.orderCode}.`;
          notifType = "ORDER_COMPLETED";
          activityType = "ORDER_COMPLETED";
          activityDesc = `Menyelesaikan pesanan ${order.orderCode} (${order.gigTitleSnapshot}).`;
          break;
        }

        case "CANCEL": {
          if (!isBuyer) {
            throw new OrderActionError("Hanya pembeli yang dapat membatalkan pesanan.", 403);
          }
          if (
            order.status !== "PENDING_PAYMENT" &&
            order.status !== "WAITING_CONFIRMATION" &&
            order.status !== "WAITING_SELLER" &&
            order.status !== "ACCEPTED"
          ) {
            throw new OrderActionError(
              "Pesanan yang sudah mulai dikerjakan tidak dapat dibatalkan.",
              400
            );
          }
          nextStatus = "CANCELLED";
          updateData.rejectionReason = note || "Dibatalkan oleh pembeli.";
          if (isOrderPaid) {
            updateData.paymentStatus = "REFUNDED";
            nextPaymentRecordStatus = "REFUNDED";
          } else {
            updateData.paymentStatus = "EXPIRED";
            nextPaymentRecordStatus = "EXPIRED";
          }
          historyNote = note ? `Dibatalkan oleh pembeli: ${note}` : "Dibatalkan oleh pembeli.";
          notifTitle = "Pesanan Dibatalkan";
          notifMessage = `${order.buyer.name} membatalkan pesanan ${order.orderCode}.`;
          notifType = "ORDER_CANCELLED";
          activityType = "ORDER_CANCELLED";
          activityDesc = `Membatalkan pesanan ${order.orderCode}.`;
          break;
        }

        default:
          throw new OrderActionError("Aksi tidak dikenal.", 400);
      }

      if (nextPaymentRecordStatus && order.payment) {
        await tx.payment.update({
          where: { id: order.payment.id },
          data: { paymentStatus: nextPaymentRecordStatus }
        });
      }

      const saved = await tx.order.update({
        where: { id: order.id },
        data: {
          ...updateData,
          status: nextStatus,
          statusHistory: {
            create: {
              actorId: user.id,
              fromStatus: order.status,
              toStatus: nextStatus,
              note: historyNote
            }
          }
        },
        include: {
          gig: { select: { id: true, title: true, slug: true } },
          buyer: { select: { id: true, name: true, email: true, faculty: true, major: true } },
          seller: { select: { id: true, name: true, email: true, faculty: true, major: true } },
          review: true,
          payment: true,
          statusHistory: {
            orderBy: { createdAt: "asc" },
            include: { actor: { select: { id: true, name: true } } }
          }
        }
      });

      await createNotification(tx, {
        userId: notifTargetId,
        title: notifTitle,
        message: notifMessage,
        type: notifType,
        link: `/dashboard/orders/${order.id}`
      });

      await recordActivity(tx, {
        userId: user.id,
        type: activityType,
        description: activityDesc,
        link: `/dashboard/orders/${order.id}`
      });

      return saved;
    });

    return NextResponse.json({ order: updatedOrder }, { status: 200 });
  } catch (error) {
    if (error instanceof OrderActionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Order PATCH error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui status pesanan." },
      { status: 500 }
    );
  }
}
