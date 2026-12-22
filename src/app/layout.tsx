import type { Metadata } from "next";
import "./globals.css";
import { getSiteUrl, SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo";
import { Footer } from "@/components/Footer";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Twiggy Genie — Safe Food Ordering Across India",
    template: "%s | Twiggy Genie",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteUrl,
    siteName: SITE_NAME,
    title: "Twiggy Genie — Safe Food Ordering Across India",
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Twiggy Genie — Safety-first food ordering across India",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Twiggy Genie — Safe Food Ordering Across India",
    description: SITE_DESCRIPTION,
    images: ["/opengraph-image"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITE_NAME,
      url: siteUrl,
      description: SITE_DESCRIPTION,
    },
    {
      "@context": "https://schema.org",
      "@type": "FoodEstablishment",
      name: SITE_NAME,
      url: siteUrl,
      description: SITE_DESCRIPTION,
      servesCuisine: [
        "South Indian",
        "North Indian",
        "Biryani",
        "Chinese",
        "Street Food",
        "Healthy",
        "Desserts",
        "Seafood",
      ],
      areaServed: [
        "Bengaluru",
        "Mumbai",
        "Delhi",
        "Hyderabad",
        "Chennai",
        "Pune",
      ],
      priceRange: "₹₹",
      currenciesAccepted: "INR",
      acceptsReservations: false,
    },
  ];

  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <div className="flex-1">{children}</div>
        <Footer />
      </body>
    </html>
  );
}
