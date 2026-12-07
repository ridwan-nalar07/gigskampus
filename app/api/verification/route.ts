import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createNotification, recordActivity } from "@/lib/activity";
import { validateVerificationInput } from "@/lib/validation";

class VerificationSubmitError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Anda belum login." }, { status: 401 });
    }

    const scope = request.nextUrl.searchParams.get("scope");
    if (scope === "admin") {
      if (user.role !== "ADMIN") {
        return NextResponse.json(
          { error: "Hanya admin yang dapat melihat antrean verifikasi." },
          { status: 403 }
        );
      }

      const [pendingRequests, reviewedRequests] = await Promise.all([
        prisma.verificationRequest.findMany({
          where: { status: "PENDING" },
          orderBy: { submittedAt: "asc" },
          include: {
            user: { select: { id: true, name: true, email: true } }
          }
        }),
        prisma.verificationRequest.findMany({
          where: { status: { in: ["VERIFIED", "REJECTED"] } },
          orderBy: { reviewedAt: "desc" },
          take: 10,
          include: {
            user: { select: { id: true, name: true, email: true } }
          }
        })
      ]);

      return NextResponse.json({ pendingRequests, reviewedRequests }, { status: 200 });
    }

    const requests = await prisma.verificationRequest.findMany({
      where: { userId: user.id },
      orderBy: { submittedAt: "desc" }
    });

    return NextResponse.json({ requests }, { status: 200 });
  } catch (error) {
    console.error("Verification GET error:", error);
    return NextResponse.json(
      { error: "Gagal memuat pengajuan verifikasi." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Anda belum login." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const validated = validateVerificationInput(body);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const { studentId, faculty, major, documentNote } = validated.data;

    const created = await prisma.$transaction(async (tx) => {
      const currentUser = await tx.user.findUnique({
        where: { id: user.id },
        select: { id: true, name: true, verificationStatus: true }
      });

      if (!currentUser) {
        throw new VerificationSubmitError("Akun tidak ditemukan.", 404);
      }

      if (currentUser.verificationStatus === "VERIFIED") {
        throw new VerificationSubmitError("Akun Anda sudah berstatus Terverifikasi.", 400);
      }

      if (currentUser.verificationStatus === "PENDING") {
        throw new VerificationSubmitError(
          "Pengajuan verifikasi Anda sedang menunggu pemeriksaan.",
          400
        );
      }

      const existingPending = await tx.verificationRequest.findFirst({
        where: { userId: user.id, status: "PENDING" },
        select: { id: true }
      });

      if (existingPending) {
        throw new VerificationSubmitError(
          "Pengajuan verifikasi Anda sedang menunggu pemeriksaan.",
          400
        );
      }

      const reqRecord = await tx.verificationRequest.create({
        data: {
          userId: user.id,
          studentId,
          faculty,
          major,
          documentNote,
          status: "PENDING"
        }
      });

      await tx.user.update({
        where: { id: user.id },
        data: {
          studentId,
          faculty,
          major,
          verificationStatus: "PENDING",
          verificationNote: null
        }
      });

      await createNotification(tx, {
        userId: user.id,
        title: "Pengajuan Verifikasi Dikirim",
        message: "Pengajuan verifikasi Anda sedang menunggu pemeriksaan admin.",
        type: "VERIFICATION_SUBMITTED",
        link: "/dashboard/verification"
      });

      const admins = await tx.user.findMany({
        where: { role: "ADMIN", id: { not: user.id } },
        select: { id: true }
      });

      for (const admin of admins) {
        await createNotification(tx, {
          userId: admin.id,
          title: "Pengajuan Verifikasi Baru",
          message: `${currentUser.name} (NIM ${studentId}) mengajukan verifikasi mahasiswa.`,
          type: "VERIFICATION_PENDING",
          link: "/dashboard/verification"
        });
      }

      await recordActivity(tx, {
        userId: user.id,
        type: "VERIFICATION_SUBMITTED",
        description: "Mengirim pengajuan verifikasi mahasiswa internal.",
        link: "/dashboard/verification"
      });

      return reqRecord;
    });

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (error) {
    if (error instanceof VerificationSubmitError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Verification POST error:", error);
    return NextResponse.json(
      { error: "Gagal mengirim pengajuan verifikasi." },
      { status: 500 }
    );
  }
}
