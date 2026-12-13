import type { Metadata, Viewport } from "next";
import "./theme.css";
export const metadata: Metadata = {
  title: "しんこま！ 神駒大戦 SHIN-KOMA",
  description: "リンとユウと遊ぶ、わくわく将棋バトル。駒の動きから楽しく練習しよう！",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/paw.svg" },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#62d9ff",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
