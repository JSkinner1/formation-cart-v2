import type { Metadata } from "next";
import "./globals.css";
import AccountAccess from "./account-access";

export const metadata: Metadata = {
  title: "Form Flow | Business Formation",
  description: "Choose a business formation package and prepare your state-specific filing quote.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><header className="ff-header"><a className="ff-wordmark" href="https://theskinnerenterpri.wixsite.com/form-flow">Form Flow</a><nav aria-label="Main navigation" className="ff-nav"><a href="https://theskinnerenterpri.wixsite.com/form-flow">Home</a><a href="/">Business Formation Packages</a><a href="/dashboard">Client Account</a></nav><AccountAccess /></header>{children}</body>
    </html>
  );
}
