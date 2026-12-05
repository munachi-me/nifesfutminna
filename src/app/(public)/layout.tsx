import { PublicFooter, PublicHeader } from "@/components/Brand";
import { SITE, SOCIALS } from "@/content/site";

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "NGO",
      "@id": `${SITE.url}#organisation`,
      name: SITE.name,
      url: SITE.url,
      logo: `${SITE.url.replace(/\/$/, "")}/nifes-logo.png`,
      description: SITE.description,
      email: SITE.email,
      areaServed: "Federal University of Technology, Minna",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Minna",
        addressRegion: "Niger State",
        addressCountry: "NG",
      },
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "General enquiries",
        email: SITE.email,
        availableLanguage: ["en"],
      },
      location: [
        {
          "@type": "Place",
          name: "Chapel of Grace — GK Campus",
          address: {
            "@type": "PostalAddress",
            streetAddress: "Chapel of Grace, FUT Minna",
            addressLocality: "Gidan Kwano, Minna",
            addressRegion: "Niger State",
            addressCountry: "NG",
          },
        },
        {
          "@type": "Place",
          name: "Chapel of Grace — Bosso Campus",
          address: {
            "@type": "PostalAddress",
            streetAddress: "Chapel of Grace, FUT Minna",
            addressLocality: "Bosso, Minna",
            addressRegion: "Niger State",
            addressCountry: "NG",
          },
        },
      ],
      parentOrganization: {
        "@type": "NGO",
        name: SITE.national.name,
        url: SITE.national.url,
      },
      sameAs: SOCIALS.map((social) => social.href),
    },
    {
      "@type": "WebSite",
      "@id": `${SITE.url}#website`,
      url: SITE.url,
      name: SITE.name,
      description: SITE.description,
      inLanguage: "en-NG",
      publisher: { "@id": `${SITE.url}#organisation` },
    },
  ],
};

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="public-site min-h-screen">
      <a
        href="#main-content"
        className="fixed left-4 top-4 z-[60] -translate-y-24 rounded-full bg-[#17162e] px-4 py-2 text-sm font-semibold text-white transition focus:translate-y-0"
      >
        Skip to content
      </a>
      <PublicHeader />
      <main id="main-content">{children}</main>
      <PublicFooter />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
    </div>
  );
}
