import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Formation Cart Prototype",
  description: "Non-production Wix Cart V2 prototype",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
