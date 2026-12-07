import { NextRequest, NextResponse } from "next/server";
import { createNotification, recordActivity } from "@/lib/activity";
import { getPaymentProvider } from "@/lib/payment/provider";
import { prisma } from "@/lib/prisma";

const ALLOWED_WEBHOOK_STATUSES = new Set(["PAID", "FAILED", "EXPIRED"]);

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-payment-signature");
    const provider = getPaymentProvider();

    if (!provider.isConfigured()) {
      return NextResponse.json(
        { error: "Payment gateway belum dikonfigurasi." },
        { status: 503 }
      );
    }

    if (!provider.verifyWebhookSignature(rawBody, signature)) {
      return NextResponse.json(
        { error: "Signature webhook tidak valid." },
        { status: 401 }
      );
    }

    let payload: {
      paymentReference?: string;
      amount?: number;
      status?: "PAID" | "FAILED" | "EXPIRED";
      providerTransactionId?: string;
    };

    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        { error: "Format payload webhook tidak valid." },
        { status: 400 }
      );
    }

    if (
      !payload ||
      typeof payload.paymentReference !== "string" ||
      !payload.paymentReference.trim() ||
      typeof payload.status !== "string" ||
      !ALLOWED_WEBHOOK_STATUSES.has(payload.status)
    ) {
      return NextResponse.json(
        { error: "Payload webhook tidak lengkap atau status tidak valid." },
        { status: 400 }
      );
    }

    const payment = await prisma.payment.findUnique({
      where: { paymentReference: payload.paymentReference.trim() },
      include: { order: true }
    });

    if (!payment) {
      return NextResponse.json(
        { error: "Referensi pembayaran tidak ditemukan." },
        { status: 404 }
      );
    }

    if (typeof payload.amount === "number" && payload.amount !== payment.amount) {
      return NextResponse.json(
        { error: "Nominal webhook tidak sesuai dengan tagihan." },
        { status: 400 }
      );
    }

    // Idempotency: ignore duplicate PAID events
    if (payment.paymentStatus === "PAID") {
      return NextResponse.json({ ok: true, idempotent: true }, { status: 200 });
    }

    await prisma.$transaction(async (tx) => {
      const nextPaymentStatus = payload.status!;
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          paymentStatus: nextPaymentStatus,
          providerTransactionId:
            payload.providerTransactionId ?? payment.providerTransactionId,
          paidAt: nextPaymentStatus === "PAID" ? new Date() : null
        }
      });

      const nextOrderStatus =
        nextPaymentStatus === "PAID"
          ? "WAITING_SELLER"
          : nextPaymentStatus === "EXPIRED"
            ? "EXPIRED"
            : "PAYMENT_FAILED";

      await tx.order.update({
        where: { id: payment.orderId },
        data: {
          paymentStatus: nextPaymentStatus,
          status: nextOrderStatus,
          statusHistory: {
            create: {
              fromStatus: payment.order.status,
              toStatus: nextOrderStatus,
              note: `Pembaruan pembayaran dari ${provider.name}: ${nextPaymentStatus}.`
            }
          }
        }
      });

      await createNotification(tx, {
        userId: payment.order.buyerId,
        title:
          nextPaymentStatus === "PAID"
            ? "Pembayaran Terverifikasi"
            : "Pembayaran Gagal / Kedaluwarsa",
        message:
          nextPaymentStatus === "PAID"
            ? `Pembayaran untuk pesanan ${payment.order.orderCode} telah terverifikasi.`
            : `Pembayaran pesanan ${payment.order.orderCode} berstatus ${nextPaymentStatus}.`,
        type: nextPaymentStatus === "PAID" ? "PAYMENT_PAID" : "PAYMENT_FAILED",
        link: `/dashboard/orders/${payment.orderId}`
      });

      if (nextPaymentStatus === "PAID") {
        await createNotification(tx, {
          userId: payment.order.sellerId,
          title: "Pesanan Siap Dikonfirmasi",
          message: `Pembayaran pesanan ${payment.order.orderCode} telah diterima. Silakan konfirmasi pesanan.`,
          type: "ORDER_NEW",
          link: `/dashboard/orders/${payment.orderId}`
        });
      }

      await recordActivity(tx, {
        userId: payment.order.buyerId,
        type: "PAYMENT_UPDATED",
        description: `Status pembayaran ${payment.paymentReference}: ${nextPaymentStatus}.`,
        link: `/dashboard/orders/${payment.orderId}`
      });
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    console.error("Payment webhook error:", error);
    return NextResponse.json(
      { error: "Gagal memproses webhook pembayaran." },
      { status: 500 }
    );
  }
}
