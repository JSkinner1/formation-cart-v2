import type { Metadata } from "next";
import "./globals.css";
import "./obsidian.css";
import AppearanceSwitch from "./appearance-switch";
import AccountAccess from "./account-access";
import BusinessAssistant from "./business-assistant";

export const metadata: Metadata = {
  title: "Skinner One | Business Formation",
  description: "Choose a business formation package and prepare your state-specific filing quote.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="skinner-one"><AppearanceSwitch /><header className="ff-header"><a className="ff-wordmark" href="https://theskinnerenterpri.wixsite.com/form-flow">Skinner One</a><a className="ff-return" href="https://theskinnerenterpri.wixsite.com/form-flow">Return to website</a><a className="ff-return" href="/faq">Frequently asked questions</a><AccountAccess /></header>{children}<BusinessAssistant /></body>
    </html>
  );
}
