import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AuthProvider } from "@/lib/firebase/auth-context";
import { AppFrame } from "@/components/app-frame";
import "./globals.css";

export const metadata: Metadata = {
  title: "Memory Card — AI 智慧字彙卡",
  description: "以智慧字卡與間隔複習，打造你的英文單字學習節奏。",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="zh-Hant-TW">
      <body>
        <AuthProvider>
          <AppFrame>{children}</AppFrame>
        </AuthProvider>
      </body>
    </html>
  );
}
