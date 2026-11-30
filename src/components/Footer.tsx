"use client";

import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import { DEFAULT_FOOTER } from "@/lib/siteContent";

export interface FooterLink {
  label: string;
  href: string;
}

export interface FooterColumn {
  title: string;
  type: "links" | "account";
  links: FooterLink[];
  linksLoggedIn: FooterLink[];
}

/** The magic href that renders the Sign Out button instead of a link. */
const SIGNOUT_HREF = "__signout__";

/**
 * Storefront footer. The columns are widgets managed from Admin → Footer:
 * each one has a title and a list of links (picked from the store's pages
 * or typed by hand). An "account" column is session-aware — logged-out
 * visitors see one list, logged-in customers another (with a Sign Out
 * button). While the session is still loading, the logged-out links show —
 * same as the header's account menu.
 */
export default function Footer({
  aboutText,
  copyrightText,
  columns,
  initialLoggedIn,
}: {
  aboutText: string;
  copyrightText: string;
  columns?: FooterColumn[];
  initialLoggedIn: boolean;
}) {
  const { data: session, status } = useSession();
  // Server-rendered value while the session is still loading, so the
  // footer shows the right links on first paint; useSession takes over after.
  const loggedIn = status === "loading" ? initialLoggedIn : Boolean(session?.user);
  const cols: FooterColumn[] =
    columns && columns.length > 0 ? columns : (DEFAULT_FOOTER.columns as FooterColumn[]);

  const renderLink = (link: FooterLink, key: number) => {
    if (link.href === SIGNOUT_HREF) {
      return (
        <li key={key}>
          <button onClick={() => signOut({ callbackUrl: "/" })} className="text-red-400 hover:text-orange-400">
            {link.label || "Sign Out"}
          </button>
        </li>
      );
    }
    return (
      <li key={key}>
        <Link href={link.href} className="hover:text-orange-400">
          {link.label}
        </Link>
      </li>
    );
  };

  return (
    <footer className="mt-16 border-t border-zinc-100 bg-zinc-900 text-zinc-300">
      <div className={`mx-auto grid max-w-7xl gap-10 px-4 py-12 ${cols.length >= 4 ? "md:grid-cols-5" : "md:grid-cols-4"}`}>
        <div>
          <p className="text-2xl font-black text-white">
            aa<span className="text-orange-500">trend</span>
          </p>
          <p className="mt-3 text-sm text-zinc-400">{aboutText}</p>
        </div>
        {cols.map((col, i) => {
          const links = col.type === "account" ? (loggedIn ? col.linksLoggedIn : col.links) : col.links;
          if (links.length === 0) return null;
          return (
            <div key={i}>
              <h3 className="font-bold text-white">{col.title}</h3>
              <ul className="mt-3 space-y-2 text-sm">{links.map((link, j) => renderLink(link, j))}</ul>
            </div>
          );
        })}
      </div>
      <div className="border-t border-zinc-800 py-4 text-center text-xs text-zinc-500">
        {copyrightText || `© ${new Date().getFullYear()} aatrend. All rights reserved.`}
      </div>
    </footer>
  );
}
