import type { Metadata } from "next";
import "./globals.css";
import "./obsidian.css";
import SiteChrome from "./glass/site-chrome";

export const metadata: Metadata = {
  title: "Skinner One | Business Formation",
  description: "Choose a business formation package and prepare your state-specific filing quote.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="skinner-one"><SiteChrome>{children}</SiteChrome></body>
    </html>
  );
}
