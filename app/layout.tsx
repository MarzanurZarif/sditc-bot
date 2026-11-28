import "./globals.css";
import { IBM_Plex_Sans } from "next/font/google";
import type { Metadata } from "next";

const body = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-body" });

export const metadata: Metadata = { title: "GuildKeeper", description: "Moderation, invites and Facebook posts for your Discord server." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={body.variable}>{children}</body>
    </html>
  );
}
