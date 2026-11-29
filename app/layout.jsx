import "./globals.css";
import Script from "next/script";

export const metadata = {
  title: "Talk2Air — Instant 1-on-1 P2P Voice & Live Text Chat",
  description:
    "Talk 1-on-1 with real people worldwide using crystal-clear peer-to-peer voice and simultaneous text chat. Filter by country, practice languages, and make friends.",
  keywords: [
    "1 on 1 voice chat",
    "p2p voice chat",
    "talk to strangers voice",
    "english speaking practice online",
  ],
  openGraph: {
    title: "Talk2Air — Instant 1-on-1 P2P Voice & Text Chat",
    description: "Crystal-clear peer-to-peer voice + live text chat in one unified session.",
    type: "website",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <Script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXXXXXXXXXX"
          crossOrigin="anonymous"
          strategy="afterInteractive"
        />
      </head>
      <body
        suppressHydrationWarning
        className="bg-[#090B10] text-zinc-100 antialiased selection:bg-indigo-500 selection:text-white"
      >
        {children}
      </body>
    </html>
  );
}