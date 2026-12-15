import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "PMDeck — Turn messy meetings into product docs",
    template: "%s | PMDeck",
  },
  description:
    "PMDeck helps product teams transform transcripts, feedback, and raw notes into structured product documentation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={GeistSans.variable}>
      <body className="min-h-screen antialiased">
        <aside className="flex items-center justify-center gap-2 bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-800">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-indigo-600" />
          Demo mode — No real payments
        </aside>
        {children}
      </body>
    </html>
  );
}
