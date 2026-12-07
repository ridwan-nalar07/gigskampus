import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createNotification, recordActivity } from "@/lib/activity";
import { validateReviewInput } from "@/lib/validation";

class ReviewError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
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
    const validated = validateReviewInput(body);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const { rating, comment } = validated.data;

    const review = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: context.params.id },
        include: { review: true }
      });

      if (!order || order.buyerId !== user.id) {
        throw new ReviewError(
          "Anda tidak memiliki izin memberi ulasan untuk pesanan ini.",
          403
        );
      }

      if (order.status !== "COMPLETED") {
        throw new ReviewError(
          "Ulasan hanya dapat diberikan setelah pesanan selesai.",
          400
        );
      }

      if (order.review) {
        throw new ReviewError("Pesanan ini sudah diberi ulasan.", 409);
      }

      const created = await tx.review.create({
        data: {
          rating,
          comment,
          orderId: order.id,
          gigId: order.gigId,
          reviewerId: user.id
        }
      });

      await createNotification(tx, {
        userId: order.sellerId,
        title: "Ulasan Baru Diterima",
        message: `${user.name} memberikan rating ${rating}/5 untuk pesanan ${order.orderCode}.`,
        type: "REVIEW_RECEIVED",
        link: `/dashboard/orders/${order.id}`
      });

      await recordActivity(tx, {
        userId: order.sellerId,
        type: "REVIEW_RECEIVED",
        description: `Menerima ulasan ${rating}/5 pada jasa "${order.gigTitleSnapshot}".`,
        link: `/gigs/${order.gigId}`
      });

      return created;
    });

    return NextResponse.json({ review }, { status: 201 });
  } catch (error) {
    if (error instanceof ReviewError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "Pesanan ini sudah diberi ulasan." },
        { status: 409 }
      );
    }
    console.error("Order review POST error:", error);
    return NextResponse.json(
      { error: "Gagal mengirim ulasan." },
      { status: 500 }
    );
  }
}
