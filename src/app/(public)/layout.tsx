import { PublicFooter, PublicHeader } from "@/components/Brand";
import { SITE, SOCIALS } from "@/content/site";

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "NGO",
      "@id": `${SITE.url}#organisation`,
      name: SITE.name,
      alternateName: SITE.national.shortName,
      url: SITE.url,
      logo: `${SITE.url.replace(/\/$/, "")}/nifes-logo.png`,
      description: SITE.description,
      email: SITE.national.email,
      telephone: SITE.national.phone,
      address: {
        "@type": "PostalAddress",
        streetAddress: "No. 22 JD Gomwalk Boulevard, GRA",
        addressLocality: "Jos",
        addressRegion: "Plateau State",
        addressCountry: "NG",
      },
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
