import type { Metadata, Viewport } from "next";
import "./theme.css";
export const metadata: Metadata = {
  title: "神駒大戦 SHIN-KOMA",
  description: "神力と知略で盤上を覆す、和風ファンタジー将棋。",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/crest.svg" },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#090f1e",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
