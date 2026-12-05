# Public website

The public site lives under `src/app/(public)` and shares one layout, header and footer. It is intentionally separate from the member and admin shells: warm editorial styling for public content, restrained utility styling for authenticated work.

## Routes

| Route | Purpose |
|---|---|
| `/` | Photo-led homepage: local introduction, campuses, fellowship life, programs, updates, social media and join call to action |
| `/about` | Local chapter identity and a brief link to the wider NIFES movement |
| `/programs` | Public upcoming programs and the 13 local Cardinal Programs |
| `/campuses` | GK and Bosso overview with Chapel of Grace locations |
| `/campuses/[campusKey]` | Campus units, Main House council, public updates, location and President contact |
| `/fellowship` | Fellowship life and the weekly rhythm |
| `/fellowship/units` | The nine serving units |
| `/fellowship/families` | Cohort families and the FYB Cord rule |
| `/fellowship/dcg` | Discipleship Cell Groups, currently GK only |
| `/gallery` | Approved-media collection, YouTube videos and official channels |
| `/announcements` | Public announcements only |
| `/services` | Available service types |
| `/services/request` | No-account service request form |
| `/contact` | GK and Bosso locations, directions, campus President phones, email and social links |
| `/privacy`, `/terms` | Public policy pages |

The former national About pages (`/about/vision-mission`, `/about/core-values`, `/about/beliefs`, `/about/philosophy`, `/about/history`) redirect permanently to `/about`. National vision, values, doctrine, philosophy and history are no longer reproduced on the local chapter site.

## Content sources and editorial rules

- The public site is local-first. It keeps only a short statement and link identifying NIFES FUTMinna as part of the wider NIFES movement.
- Local organisational content comes from the project System Guide: campuses, units, families, Cardinal Programs, DCG location and roles.
- Do not invent local dates, leaders, meeting times, addresses, phone numbers or photographs. Where the chapter has not supplied a verified detail, the page says so and invites the content owner to supply it.
- The gallery does not scrape Facebook, Instagram or YouTube, and does not present stock images as fellowship events. Approved media is added through the application's Cloudinary storage module.
- Programme titles remain free text in the application. The Cardinal Programs list is reference content, not a restrictive enum.
- Official public links are Facebook, Instagram, Audiomack, Spotify, YouTube and `nifesfutminna25@gmail.com`. TikTok is not an official public channel.

## Campus contact

Both campuses meet at Chapel of Grace, FUT Minna. The contact and campus pages show separate Google Maps search links for GK and Bosso.

The public campus President phone is resolved server-side from the current active `LeadershipAssignment` for the `PRESIDENT` position. It uses the assigned user's profile phone, requires an active user account and an assignment that has started and not ended. There is no publication-consent toggle. If the position is vacant, the assignment is inactive, the user is inactive or no phone is on file, the page shows a fallback to the official social media channels.

## SEO

- Root metadata, canonical URLs, Open Graph and Twitter cards are defined in `src/app/layout.tsx` and `src/lib/seo.ts`.
- `src/app/sitemap.ts` lists canonical public routes only.
- `src/app/robots.ts` disallows admin, API, member and private file routes.
- `src/app/opengraph-image.tsx` generates the default social card.
- The public layout emits `NGO` and `WebSite` structured data for the local chapter, with Chapel of Grace locations for GK and Bosso, the local email and the five official social profiles. It does not attach national office contact details to the local organisation.

## Tests

`tests/unit/public-content.test.ts` verifies local content and the exact official social links; `tests/unit/leadership-contact.test.ts` covers active, vacant, missing-phone, inactive and campus-separation cases; `tests/e2e/public-site.spec.ts` checks public routes, redirects, official links, campus directions and mobile navigation.
