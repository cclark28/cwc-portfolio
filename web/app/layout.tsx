import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { mono, grotesk } from "@/lib/fonts";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_TITLE = "Charlie Clark | Designer & Comic Book Artist";
const SITE_DESCRIPTION =
  "Charlie Clark is a senior creative designer and comic book artist. Brand, print, packaging, HTML5 ads, and motion. Currently at DemandScience.";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.charleswclark.com"),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    type: "website",
    url: "https://www.charleswclark.com",
    siteName: "Charles W. Clark",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    creator: "@charleswclarkII",
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Charles W. Clark",
  alternateName: ["Charlie Clark"],
  jobTitle: "Senior Creative Designer",
  description: SITE_DESCRIPTION,
  worksFor: { "@type": "Organization", name: "DemandScience" },
  url: "https://www.charleswclark.com",
  sameAs: [
    "https://www.behance.net/charlieclark",
    "https://dribbble.com/charlieclark",
  ],
  knowsAbout: [
    "graphic design",
    "brand design",
    "packaging design",
    "HTML5 advertising",
    "motion design",
    "comic book art",
    "photography",
  ],
  hasOccupation: [
    { "@type": "Occupation", name: "Designer" },
    { "@type": "Occupation", name: "Comic Book Artist" },
  ],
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
      <body className={`${mono.variable} ${grotesk.variable} min-h-full flex flex-col`}>
        <a href="#main-content" className="skip-link">Skip to content</a>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(personJsonLd),
          }}
        />
        {children}
      </body>
    </html>
  );
}
