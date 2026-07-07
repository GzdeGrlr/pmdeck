import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "PM Copilot — Turn messy meetings into product docs",
    template: "%s | PM Copilot",
  },
  description:
    "PM Copilot helps product teams transform transcripts, feedback, and raw notes into structured product documentation.",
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
