import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "FlagGuard AI",
  description: "Ship faster. Release safer.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
