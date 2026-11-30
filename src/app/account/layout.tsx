import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import AccountNav from "@/components/AccountNav";
import { authOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Logged-in customer account area (/account/*). Redirects to /login when
 * not signed in. Desktop: sidebar + content. Mobile: the nav becomes a
 * horizontal scrollable tab bar and the cards stack.
 */
export default async function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/account");

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 md:py-8">
      <div className="grid gap-6 md:grid-cols-[240px_1fr]">
        <AccountNav />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
