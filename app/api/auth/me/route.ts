import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, SAFE_USER_SELECT } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recordActivity } from "@/lib/activity";
import { validateProfileInput } from "@/lib/validation";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Anda belum login." }, { status: 401 });
  }
  return NextResponse.json({ user }, { status: 200 });
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Sesi berakhir. Silakan login kembali." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    const validated = validateProfileInput(body);

    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const { email } = validated.data;
    if (email !== user.email) {
      const existingEmail = await prisma.user.findUnique({
        where: { email },
        select: { id: true }
      });
      if (existingEmail && existingEmail.id !== user.id) {
        return NextResponse.json(
          { error: "Email tersebut sudah digunakan oleh akun lain." },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.user.update({
        where: { id: user.id },
        data: validated.data,
        select: SAFE_USER_SELECT
      });

      await recordActivity(tx, {
        userId: user.id,
        type: "PROFILE_UPDATED",
        description: "Memperbarui informasi profil mahasiswa.",
        link: "/dashboard/profile"
      });

      return saved;
    });

    return NextResponse.json({ user: updated }, { status: 200 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "Email tersebut sudah digunakan oleh akun lain." },
        { status: 409 }
      );
    }
    console.error("Profile update error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui profil mahasiswa." },
      { status: 500 }
    );
  }
}
