import type { Metadata } from "next";
import "./globals.css";
import "./obsidian.css";
import "./glass/phase7.css";
import Phase7Water from "./glass/phase7-water";
import {isolatedPhase7} from "./glass/phase7-site";
import SiteChrome from "./glass/site-chrome";

export const metadata: Metadata = {
  title: "Skinner One | Business Formation",
  description: "Choose a business formation package and prepare your state-specific filing quote.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-appearance="dark" suppressHydrationWarning>
      <body className="skinner-one"><Phase7Water/>{isolatedPhase7&&<div className="phase7-test-banner" role="note">ISOLATED DEVELOPMENT PREVIEW · Test site only · No real charges or customer data</div>}<SiteChrome>{children}</SiteChrome></body>
    </html>
  );
}
