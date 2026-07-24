import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AuthProvider } from "@/components/auth-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.AUTH_URL ?? "http://127.0.0.1:3000"),
  title: {
    default: "LockHandle",
    template: "%s | LockHandle",
  },
  description: "Lock rare Roblox usernames before someone else does",
  applicationName: "LockHandle",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/lockhandle-logo.png",
    shortcut: "/lockhandle-logo.png",
    apple: "/lockhandle-logo.png",
  },
  openGraph: {
    title: "LockHandle",
    description: "Lock rare Roblox usernames before someone else does",
    siteName: "LockHandle",
    images: [{ url: "/lockhandle-logo.png", width: 1024, height: 1024, alt: "LockHandle" }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "LockHandle",
    description: "Lock rare Roblox usernames before someone else does",
    images: ["/lockhandle-logo.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
