import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Submariner Date 126610LN — Interactive 3D Experience",
  description:
    "An interactive, photoreal 3D study of the Rolex Submariner Date reference 126610LN: scroll-driven exploded view, live timekeeping hands and a full 360° inspection mode.",
};

export const viewport: Viewport = {
  themeColor: "#05060a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
