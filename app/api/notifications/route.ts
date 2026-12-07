import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Anda belum login." }, { status: 401 });
    }

    const notifications = await prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" }
    });

    return NextResponse.json({ notifications }, { status: 200 });
  } catch (error) {
    console.error("Notification GET error:", error);
    return NextResponse.json(
      { error: "Gagal memuat notifikasi." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Anda belum login." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as { id?: string };

    if (body.id) {
      await prisma.notification.updateMany({
        where: { id: body.id, userId: user.id },
        data: { isRead: true }
      });
    } else {
      await prisma.notification.updateMany({
        where: { userId: user.id, isRead: false },
        data: { isRead: true }
      });
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    console.error("Notification PATCH error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui status notifikasi." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Anda belum login." }, { status: 401 });
    }

    const readOnly = request.nextUrl.searchParams.get("readOnly") !== "false";

    const result = await prisma.notification.deleteMany({
      where: {
        userId: user.id,
        ...(readOnly ? { isRead: true } : {})
      }
    });

    return NextResponse.json({ ok: true, deletedCount: result.count }, { status: 200 });
  } catch (error) {
    console.error("Notification bulk DELETE error:", error);
    return NextResponse.json(
      { error: "Gagal membersihkan notifikasi." },
      { status: 500 }
    );
  }
}
