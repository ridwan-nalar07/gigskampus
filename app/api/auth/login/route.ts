import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  getSessionCookieConfig,
  verifyPassword
} from "@/lib/auth";
import { validateLoginInput } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const validated = validateLoginInput(body);

    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const { email, password } = validated.data;

    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user) {
      return NextResponse.json(
        { error: "Email atau password salah." },
        { status: 401 }
      );
    }

    const isMatch = await verifyPassword(password, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { error: "Email atau password salah." },
        { status: 401 }
      );
    }

    const token = createSessionToken(user.id);
    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.nextUrl.protocol === "https:";

    const response = NextResponse.json(
      {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          studentId: user.studentId,
          university: user.university,
          faculty: user.faculty,
          major: user.major,
          avatar: user.avatar,
          role: user.role,
          verificationStatus: user.verificationStatus
        }
      },
      { status: 200 }
    );

    response.cookies.set({
      ...getSessionCookieConfig(isHttps),
      value: token
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat login. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
