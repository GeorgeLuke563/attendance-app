import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Attendance",
  description: "School attendance with kiosk check-in by ID card or PIN.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
