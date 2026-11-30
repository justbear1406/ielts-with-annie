import type { Metadata } from "next";
import { Be_Vietnam_Pro, Lexend } from "next/font/google";
import "./globals.css";

const body = Be_Vietnam_Pro({ subsets: ["latin", "vietnamese"], weight: ["400", "500", "600", "700"], variable: "--font-body" });
const display = Lexend({ subsets: ["latin", "vietnamese"], weight: ["500", "600", "700"], variable: "--font-display" });

export const metadata: Metadata = {
  title: "IELTS with Annie",
  description: "Lớp IELTS của cô Annie: bài tập, chấm Writing và bảng xếp hạng",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className={`${body.variable} ${display.variable} min-h-screen`}>{children}</body>
    </html>
  );
}
