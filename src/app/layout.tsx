import { headers } from "next/headers";
export const dynamic = "force-dynamic";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Focus — 每周科技信号",
  description: "GitHub 热门项目周榜与科技前沿简报。",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const policy = (await headers()).get("x-focus-policy");
  return (
    <html lang="zh-CN">
      <head>{policy && <meta httpEquiv="Content-Security-Policy" content={policy} />}</head>
      <body>{children}</body>
    </html>
  );
}
