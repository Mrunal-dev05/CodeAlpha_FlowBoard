import type { Metadata } from "next";
import { Inter, Manrope, Instrument_Serif } from "next/font/google";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import "@/styles/globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope" });
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-instrument-serif",
});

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
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${manrope.variable} ${instrumentSerif.variable}`}
    >
      <body className="min-h-screen bg-[var(--fb-bg)] text-[var(--fb-text)] font-sans antialiased">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
