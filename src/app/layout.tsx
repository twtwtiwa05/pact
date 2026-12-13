import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SERVICE_DESCRIPTION, SERVICE_NAME, SERVICE_TAGLINE } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: `${SERVICE_NAME} — ${SERVICE_TAGLINE}`, template: `%s · ${SERVICE_NAME}` },
  description: SERVICE_DESCRIPTION,
  openGraph: {
    title: `${SERVICE_NAME} — ${SERVICE_TAGLINE}`,
    description: SERVICE_DESCRIPTION,
    type: "website",
    locale: "ko_KR",
  },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f5efe3",
};

const PRETENDARD_CSS =
  "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css";
/* 합의안 제목과 도장에만 쓰는 명조. 필요한 굵기만 받는다 */
const SERIF_CSS = "https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@600;900&display=swap";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={PRETENDARD_CSS} />
        <link rel="stylesheet" href={SERIF_CSS} />
      </head>
      <body>{children}</body>
    </html>
  );
}
