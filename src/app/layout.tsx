import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Signal Weekly — 每周科技信号",
  description: "GitHub 热门项目周榜与科技前沿简报。",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
