"use client";

import { usePathname } from "next/navigation";
import Nav from "./nav";
import Flash from "./flash";

/**
 * App chrome lives in the root layout so it stays mounted while routes stream
 * in. The login screen opts out and owns the full viewport.
 */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "";

  if (pathname.startsWith("/login")) return <>{children}</>;

  return (
    <>
      <Nav />
      <div className="md:pl-60">
        <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-[4.75rem] sm:px-6 md:px-8 md:pb-16 md:pt-8">{children}</main>
      </div>
      <Flash />
    </>
  );
}
