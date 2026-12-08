import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Fonts live in the repo (app/fonts), so builds never depend on Google being reachable.
const display = localFont({
  src: "./fonts/unbounded-latin-wght-normal.woff2",
  variable: "--font-unbounded",
  weight: "200 900",
  display: "swap",
});
const sans = localFont({
  src: "./fonts/dm-sans-latin-wght-normal.woff2",
  variable: "--font-dm",
  weight: "100 1000",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Lydav's Club",
  description: "18+ virtual nightlife.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body className="bg-night font-sans text-bone antialiased">{children}</body>
    </html>
  );
}
