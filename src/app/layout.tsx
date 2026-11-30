import type { Metadata } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { getServerSession } from "next-auth";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import MobileBottomNav from "@/components/MobileBottomNav";
import PurchasePopup from "@/components/PurchasePopup";
import Providers from "@/components/Providers";
import { connectDB } from "@/lib/db";
import { authOptions } from "@/lib/auth";
import { SiteSettings } from "@/models/SiteSettings";
import { DEFAULT_FOOTER } from "@/lib/siteContent";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "aatrend — Discover Products You'll Love",
  description:
    "Shop the latest trending products curated for modern lifestyles. Fashion, electronics, beauty, fitness, home decor and accessories.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let announcement: { active: boolean; text: string; link: string } | null = null;
  let footerText = DEFAULT_FOOTER;
  let footerColumns = DEFAULT_FOOTER.columns;
  let footerLoggedIn = false;
  try {
    const session = await getServerSession(authOptions);
    footerLoggedIn = Boolean(session?.user);
  } catch {
    // Footer falls back to the logged-out links when the session can't be read.
  }
  try {
    await connectDB();
    const settings = await SiteSettings.findOne({ key: "site" }).lean();
    if (settings?.announcementBar) {
      announcement = settings.announcementBar as { active: boolean; text: string; link: string };
    }
    if (settings?.footer) {
      const ft = settings.footer as { aboutText?: string; copyrightText?: string; columns?: unknown };
      if (Array.isArray(ft.columns) && ft.columns.length > 0) {
        footerColumns = ft.columns as typeof DEFAULT_FOOTER.columns;
      }
      footerText = {
        aboutText: ft.aboutText || DEFAULT_FOOTER.aboutText,
        copyrightText: ft.copyrightText || "",
        columns: footerColumns,
      };
    }
  } catch {
    // Store renders with defaults when the DB is unreachable.
  }

  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} bg-white text-zinc-900 antialiased`}>
        {/* Meta Pixel — PageView on every page. Pixel ID: 2729183174184232 */}
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '2729183174184232');
fbq('track', 'PageView');`}
        </Script>
        <noscript>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img height="1" width="1" style={{ display: "none" }} src="https://www.facebook.com/tr?id=2729183174184232&ev=PageView&noscript=1" alt="" />
        </noscript>
        <Providers>
          {announcement?.active && announcement.text ? (
            <Link href={announcement.link || "/shop"} className="block bg-zinc-900 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-orange-600 print:hidden">
              {announcement.text}
            </Link>
          ) : null}
          <Header />
          <main className="min-h-[60vh] pb-20 md:pb-0">{children}</main>
          <Footer aboutText={footerText.aboutText} copyrightText={footerText.copyrightText} columns={footerColumns} initialLoggedIn={footerLoggedIn} />
          <MobileBottomNav />
          <PurchasePopup />
        </Providers>
      </body>
    </html>
  );
}
