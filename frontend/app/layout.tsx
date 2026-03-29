import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ET Gen AI Command Center",
  description: "Autonomous enterprise workflow control center for the ET Gen AI Hackathon",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
