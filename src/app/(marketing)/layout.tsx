import Link from "next/link";
import { auth } from "@/auth";
import { Brand, Arrow } from "@/components/brand";

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-2 px-3 sm:px-5">
          <Brand />
          <nav aria-label="Main" className="flex items-center gap-8 text-sm font-medium text-slate-600">
            <Link className="hidden hover:text-indigo-600 md:block" href="/#example">How it works</Link>
            <Link className="hidden hover:text-indigo-600 md:block" href="/#templates">Templates</Link>
            <Link className="hover:text-indigo-600" href="/pricing">Pricing</Link>
          </nav>
          <div className="flex items-center gap-6">
            {!session?.user && <Link className="hidden text-sm font-medium hover:text-indigo-600 sm:block" href="/login">Sign in</Link>}
            <Link className="primary-action whitespace-nowrap px-3 py-2 max-[360px]:[&>svg]:hidden text-sm sm:px-4 sm:py-2.5" href={session?.user ? "/dashboard" : "/login"}>
              {session?.user ? "Dashboard" : "Start free"} <Arrow />
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-slate-200 py-7">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 text-sm text-slate-500">
          <p>© {new Date().getFullYear()} PMDeck</p>
          <Link href="/pricing" className="hover:text-indigo-600">Plans and pricing</Link>
        </div>
      </footer>
    </div>
  );
}
