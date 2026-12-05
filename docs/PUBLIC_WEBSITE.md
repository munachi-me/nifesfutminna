# Public website

The public site lives under `src/app/(public)` and shares one layout, header and footer. It is intentionally separate from the member and admin shells: warm editorial styling for public content, restrained utility styling for authenticated work.

## Routes

| Route | Purpose |
|---|---|
| `/` | Homepage: vision, values, activities, programs, campuses, updates and join call to action |
| `/about` | Who NIFES is and how the chapter relates to the national movement |
| `/about/vision-mission` | National vision, mission and cardinal strategies |
| `/about/core-values` | The ten national core values |
| `/about/beliefs` | Doctrinal summary, aim and objectives |
| `/about/philosophy` | Student initiative and staff partnership |
| `/about/history` | Verified national timeline and the local history collection note |
| `/programs` | Public upcoming programs and the 13 local Cardinal Programs |
| `/campuses` | GK and Bosso overview |
| `/campuses/[campusKey]` | Campus units, families, executive positions and public updates |
| `/fellowship` | Fellowship life and the weekly rhythm |
| `/fellowship/units` | The nine serving units |
| `/fellowship/families` | Cohort families and the FYB Cord rule |
| `/fellowship/dcg` | Discipleship Cell Groups, currently GK only |
| `/gallery` | Media policy, official channels and the approved-media collection |
| `/announcements` | Public announcements only |
| `/services` | Available service types |
| `/services/request` | No-account service request form |
| `/contact` | Chapter channels, national office and FAQs |
| `/privacy`, `/terms` | Public policy pages |

## Content sources and editorial rules

- National vision, mission, core values, doctrine, philosophy and history are adapted from the official NIFES website (`nifes.org.ng`) and its history page. Each page links to the source.
- Local organisational content comes from the project System Guide: campuses, units, families, Cardinal Programs, DCG location and roles.
- Do not invent local dates, leaders, meeting times, addresses or photographs. Where the chapter has not supplied a verified detail, the page says so and invites the content owner to supply it.
- The gallery does not scrape Facebook, Instagram, TikTok or YouTube, and does not present stock images as fellowship events. Approved media is added through the application's Cloudinary storage module.
- Programme titles remain free text in the application. The Cardinal Programs list is reference content, not a restrictive enum.

## SEO

- Root metadata, canonical URLs, Open Graph and Twitter cards are defined in `src/app/layout.tsx` and `src/lib/seo.ts`.
- `src/app/sitemap.ts` lists canonical public routes only.
- `src/app/robots.ts` disallows admin, API, member and private file routes.
- `src/app/opengraph-image.tsx` generates the default social card.
- The public layout emits `NGO` and `WebSite` structured data with the national office contact and official social profiles.

## Tests

`tests/unit/public-content.test.ts` verifies content completeness and core values; `tests/e2e/public-site.spec.ts` checks every public route renders, social links are external, and mobile navigation exposes public pages.
