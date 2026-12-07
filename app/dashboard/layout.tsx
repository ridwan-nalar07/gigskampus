import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DashboardNav } from "@/components/DashboardNav";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [unreadNotifications, unreadMessages, pendingVerifications] = await Promise.all([
    prisma.notification.count({
      where: { userId: user.id, isRead: false }
    }),
    prisma.message.count({
      where: {
        senderId: { not: user.id },
        isRead: false,
        conversation: {
          OR: [{ buyerId: user.id }, { sellerId: user.id }]
        }
      }
    }),
    user.role === "ADMIN"
      ? prisma.verificationRequest.count({ where: { status: "PENDING" } })
      : Promise.resolve(0)
  ]);

  return (
    <div className="min-h-screen bg-[#f8faff] text-slate-900">
      <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-5 p-4 lg:flex-row lg:gap-7 lg:p-5">
        <DashboardNav
          userName={user.name}
          userRole={user.role}
          unreadNotifications={unreadNotifications}
          unreadMessages={unreadMessages}
          pendingVerifications={pendingVerifications}
        />
        <main className="min-w-0 flex-1 py-1 lg:py-2">{children}</main>
      </div>
    </div>
  );
}
