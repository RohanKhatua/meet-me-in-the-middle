import type { Metadata } from "next";
import { Overpass } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/layout";

// Overpass descends from Highway Gothic, the US road-sign typeface.
const overpass = Overpass({
  variable: "--font-overpass",
  subsets: ["latin"],
});

const title = "Meet me in the middle";
const description = "Find a place to meet where nobody gets stuck with the long trip. Everyone adds where they're starting from; we suggest places with balanced travel times.";

export const metadata: Metadata = {
  title,
  description,
  keywords: ["meeting point", "meeting place finder", "group meetup", "central location"],
  openGraph: { title, description, type: "website", siteName: title },
  twitter: { card: "summary", title, description },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={overpass.variable}>
      <body>
        <Header />
        <main>{children}</main>
      </body>
    </html>
  );
}
