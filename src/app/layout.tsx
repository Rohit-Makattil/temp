import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "FlipPages",
  description: "Immersive PDF Book Reader",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}