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
      <body><AccountAccess />{children}</body>
    </html>
  );
}
