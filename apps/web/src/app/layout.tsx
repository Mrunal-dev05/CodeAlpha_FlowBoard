import type { Metadata } from "next";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "Flowboard — Where great teams find their flow.",
  description:
    "Plan with clarity. Collaborate with purpose. Deliver with intelligence.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-[var(--fb-bg)] text-[var(--fb-text)] font-sans antialiased">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
