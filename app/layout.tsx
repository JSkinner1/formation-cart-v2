import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Form Flow | Business Formation",
  description: "Configure your Form Flow business formation package.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><header className="ff-header"><a className="ff-wordmark" href="https://theskinnerenterpri.wixsite.com/form-flow">Form Flow</a><a className="ff-return" href="https://theskinnerenterpri.wixsite.com/form-flow">Return to website</a></header>{children}</body>
    </html>
  );
}
