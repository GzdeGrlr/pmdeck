import type { Metadata } from "next";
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
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
