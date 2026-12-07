import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken
} from "@/lib/session";

export {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  createSessionToken,
  getSessionCookieConfig,
  hashPassword,
  verifyPassword,
  verifySessionToken,
  type SessionPayload
} from "@/lib/session";

export const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  studentId: true,
  university: true,
  faculty: true,
  major: true,
  bio: true,
  phone: true,
  avatar: true,
  role: true,
  verificationStatus: true,
  verificationNote: true,
  createdAt: true,
  updatedAt: true
} as const;

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  studentId: string | null;
  university: string;
  faculty: string | null;
  major: string | null;
  bio: string | null;
  phone: string | null;
  avatar: string | null;
  role: string;
  verificationStatus: string;
  verificationNote: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export async function getCurrentUser(): Promise<SafeUser | null> {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(token);
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.uid },
    select: SAFE_USER_SELECT
  });

  return user;
}
