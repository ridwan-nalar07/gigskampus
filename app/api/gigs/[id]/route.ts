import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recordActivity } from "@/lib/activity";
import { GIG_STATUSES, type GigStatus } from "@/lib/constants";
import { validateGigInput } from "@/lib/validation";

export async function GET(
  _request: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const { id } = context.params;
    const currentUser = await getCurrentUser();

    const gig = await prisma.gig.findUnique({
      where: { id },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        seller: {
          select: {
            id: true,
            name: true,
            studentId: true,
            university: true,
            faculty: true,
            major: true,
            avatar: true,
            verificationStatus: true
          }
        },
        reviews: {
          orderBy: { createdAt: "desc" },
          include: {
            reviewer: { select: { id: true, name: true } }
          }
        }
      }
    });

    if (!gig || (gig.status !== "PUBLISHED" && gig.sellerId !== currentUser?.id)) {
      return NextResponse.json(
        { error: "Jasa tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ gig }, { status: 200 });
  } catch (error) {
    console.error("Gig GET [id] error:", error);
    return NextResponse.json(
      { error: "Gagal memuat detail jasa." },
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
      return NextResponse.json(
        { error: "Silakan login terlebih dahulu." },
        { status: 401 }
      );
    }

    const { id } = context.params;
    const existing = await prisma.gig.findUnique({
      where: { id },
      select: { id: true, sellerId: true, title: true }
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Jasa tidak ditemukan." },
        { status: 404 }
      );
    }

    if (existing.sellerId !== user.id) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin untuk mengubah jasa ini." },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
    }

    // Quick status toggle (e.g. from Jasa Saya list)
    const keys = Object.keys(body);
    if (keys.length === 1 && keys[0] === "status") {
      const rawStatus =
        typeof body.status === "string" ? body.status.trim().toUpperCase() : "";
      if (!GIG_STATUSES.includes(rawStatus as GigStatus)) {
        return NextResponse.json(
          { error: "Status publikasi jasa tidak valid." },
          { status: 400 }
        );
      }

      const nextStatus = rawStatus as GigStatus;
      const updated = await prisma.$transaction(async (tx) => {
        const saved = await tx.gig.update({
          where: { id },
          data: {
            status: nextStatus,
            isActive: nextStatus === "PUBLISHED"
          },
          include: {
            category: { select: { id: true, name: true, slug: true } },
            _count: { select: { orders: true, reviews: true } }
          }
        });

        await recordActivity(tx, {
          userId: user.id,
          type: "GIG_UPDATED",
          description: `Mengubah status jasa "${existing.title}" menjadi ${nextStatus}.`,
          link: "/dashboard/gigs"
        });

        return saved;
      });

      return NextResponse.json({ gig: updated }, { status: 200 });
    }

    const validated = validateGigInput(body);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const {
      title,
      description,
      additionalInfo,
      price,
      deliveryDays,
      revisions,
      categoryId,
      thumbnailUrl,
      status,
      isActive
    } = validated.data;

    const category = await prisma.category.findUnique({
      where: { id: categoryId },
      select: { id: true }
    });

    if (!category) {
      return NextResponse.json(
        { error: "Kategori tidak valid." },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.gig.update({
        where: { id },
        data: {
          title,
          description,
          additionalInfo,
          price,
          deliveryDays,
          revisions,
          thumbnailUrl,
          status,
          isActive,
          categoryId
        },
        include: {
          category: { select: { id: true, name: true, slug: true } },
          _count: { select: { orders: true, reviews: true } }
        }
      });

      await recordActivity(tx, {
        userId: user.id,
        type: "GIG_UPDATED",
        description: `Memperbarui jasa "${title}".`,
        link: "/dashboard/gigs"
      });

      return saved;
    });

    return NextResponse.json({ gig: updated }, { status: 200 });
  } catch (error) {
    console.error("Gig PATCH error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui jasa." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Silakan login terlebih dahulu." },
        { status: 401 }
      );
    }

    const { id } = context.params;
    const existing = await prisma.gig.findUnique({
      where: { id },
      include: { _count: { select: { orders: true } } }
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Jasa tidak ditemukan." },
        { status: 404 }
      );
    }

    if (existing.sellerId !== user.id) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin untuk menghapus jasa ini." },
        { status: 403 }
      );
    }

    if (existing._count.orders > 0) {
      if (existing.status === "ARCHIVED" && !existing.isActive) {
        return NextResponse.json(
          {
            archived: true,
            gig: existing,
            message: "Jasa ini sudah berada di arsip."
          },
          { status: 200 }
        );
      }

      // Preserve transaction history by archiving instead of deleting
      const archived = await prisma.$transaction(async (tx) => {
        const saved = await tx.gig.update({
          where: { id },
          data: { status: "ARCHIVED", isActive: false }
        });
        await recordActivity(tx, {
          userId: user.id,
          type: "GIG_ARCHIVED",
          description: `Mengarsipkan jasa "${existing.title}" (memiliki ${existing._count.orders} riwayat pesanan).`,
          link: "/dashboard/gigs"
        });
        return saved;
      });

      return NextResponse.json(
        {
          archived: true,
          gig: archived,
          message:
            "Jasa memiliki riwayat transaksi sehingga diarsipkan agar riwayat pesanan tetap aman."
        },
        { status: 200 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.gig.delete({ where: { id } });
      await recordActivity(tx, {
        userId: user.id,
        type: "GIG_DELETED",
        description: `Menghapus jasa "${existing.title}".`,
        link: "/dashboard/gigs"
      });
    });

    return NextResponse.json(
      { archived: false, message: "Jasa berhasil dihapus." },
      { status: 200 }
    );
  } catch (error) {
    console.error("Gig DELETE error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus jasa." },
      { status: 500 }
    );
  }
}
