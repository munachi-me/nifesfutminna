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
| `/leadership` | Live GK and Bosso Main House Executive Council cards with photo, name, position and published contact details |
| `/fellowship` | Fellowship life and the weekly rhythm |
| `/fellowship/units` | The nine serving units |
| `/fellowship/families` | Forum families and the FYB Cord rule |
| `/fellowship/dcg` | Discipleship Cell Groups, currently GK only |
| `/gallery` | Approved-media collection, YouTube videos and official channels |
| `/announcements` | Public announcements only |
| `/services` | Available service types, grouped by name with campus coverage |
| `/services/request` | No-account service request form |
| `/contact` | GK and Bosso locations, directions, weekly schedule, campus President phones, email, social links and a link to all executive contacts |
| `/login`, `/register`, `/verify-email`, `/complete-profile`, `/forgot-password`, `/reset-password` | Member authentication screens with the shared public-facing auth shell |
| `/privacy`, `/terms` | Public policy pages |

The former national About pages (`/about/vision-mission`, `/about/core-values`, `/about/beliefs`, `/about/philosophy`, `/about/history`) redirect permanently to `/about`. The national vision, mission and core values are summarised on `/about`; national doctrine, philosophy and history are linked rather than reproduced.

## Content sources and editorial rules

- The public site is local-first. It identifies NIFES FUTMinna as part of the wider NIFES movement and links to the national fellowship for the wider story.
- Local organisational content comes from the project System Guide: campuses, units, families, Cardinal Programs, DCG location and roles.
- Vision, mission and core values follow the published wording of the Nigeria Fellowship of Evangelical Students. The local chapter does not invent alternative statements.
- The confirmed weekly rhythm is Sunday Service at 2:30 PM, Tuesday Prayer Meeting at 7:00 PM and Thursday Bible Study at 7:00 PM at both GK and Bosso. DCG activities may occasionally affect the Tuesday meeting; any change is published as a dated update.
- Do not invent local dates, leaders, meeting times, addresses, phone numbers or photographs. Where the chapter has not supplied a verified detail, the page says so and invites the content owner to supply it.
- The gallery and public sections use optimised local copies of approved images and stills from official NIFES FUTMinna channels. The current set includes 2026 photography from the existing `nifesfutminna.com.ng` website alongside the earlier official-channel images. Each source date is shown in the gallery, and each item records its source URL, platform, media type and publication date. The site does not scrape those platforms at runtime. The chapter should confirm long-term reuse permission before treating the collection as an archive.
- The homepage, About, Leadership, Programs, Announcements, Gallery and Units pages reuse authentic NIFES FUTMinna photographs. Unit group photographs are limited to the eight units with an available image on the existing website; the Academic Unit uses no substitute image.
- Public images use `src/lib/images/presentation.ts` for fit and focal-point presets. Portraits keep a 4:5 frame and face-aware crop; logos and full event/document images use `contain` so the complete image remains visible.
- Programme titles remain free text in the application. The Cardinal Programs list is reference content, not a restrictive enum.
- Official public links are Facebook, Instagram, TikTok, Audiomack, Spotify, YouTube and `nifesfutminna25@gmail.com`. The links are maintained once in `src/content/site.ts`.

## Campus contact

Both campuses meet at Chapel of Grace, FUT Minna. The contact and campus pages show separate Google Maps search links for GK and Bosso.

The public campus President phone is resolved server-side from the current active `LeadershipAssignment` for the `PRESIDENT` position. It uses the assigned user's profile phone, requires an active user account and an assignment that has started and not ended. There is no publication-consent toggle. If the position is vacant, the assignment is inactive, the user is inactive or no phone is on file, the page shows a fallback to the official social media channels.

`/leadership` is a live public projection of the current Main House Executive Councils. It reads campus leadership assignments, active Unit Heads and the current 500L Family LC (FYB Cord) directly from the database. Each card shows the person's current approved tag(s), profile photo, and call, WhatsApp and email actions when the stored contact value can produce a valid link. The phone number is not rendered as visible text or in a hover tooltip; it stays inside the `tel:` and `wa.me` links so the actions remain functional. A super-administrator reassignment therefore appears on the public page immediately; no page content is edited by hand. The page is force-dynamic and separates GK and Bosso with campus anchors. Executive photos are delivered through `/api/leaders/[userId]/photo`, which only serves a profile photo while the user holds a current public leadership record.

Campus council sections use the same compact contact cards as `/leadership`, with call, WhatsApp and email actions instead of printed numbers. Signed-in members also see executive phone numbers in the directory and on executive directory profiles. Ordinary member phone numbers, email addresses and other contact details remain private. Public leadership cards use call and WhatsApp icons instead of printed numbers.

Profile photos are public member-facing identifiers. `/api/members/[userId]/photo` serves the current photo to visitors and members, including legacy private `PROFILE_PHOTO` files, while other private documents remain authenticated.

## Authentication screens

`/login`, `/register`, `/verify-email`, `/complete-profile`, `/forgot-password` and `/reset-password` share `AuthShell`, a split-screen layout with a compact photo banner on small screens. The page is fixed to the viewport: the image panel and form header composition stay in place, and only the form column scrolls when the form is taller than the available height. The shell uses the same public typography, warm palette and dark-theme overrides as the rest of the site, while the forms keep the existing Better Auth server actions and field names. `/verify-email` lets a member request and enter a single-use 6-digit code. Registration sends the code automatically and the member portal stays closed until it is accepted. `/complete-profile` redirects to `/onboarding`, which requires a profile photo before the member dashboard opens.

Passwords use an accessible show/hide control. Submit buttons report pending state through `useFormStatus`. Error and success notices use `role="alert"` or `role="status"` as appropriate. Auth pages are marked `noindex, nofollow`.

## SEO

- Root metadata, canonical URLs, Open Graph and Twitter cards are defined in `src/app/layout.tsx` and `src/lib/seo.ts`.
- `src/app/sitemap.ts` lists canonical public routes only.
- `src/app/robots.ts` disallows admin, API, member and private file routes.
- `src/app/opengraph-image.tsx` generates the default social card.
- The public layout emits `NGO` and `WebSite` structured data for the local chapter, with Chapel of Grace locations for GK and Bosso, the local email and the six official social profiles. It does not attach national office contact details to the local organisation.

## Tests

`tests/unit/public-content.test.ts` verifies local content, the exact official social links, the confirmed weekly schedule, official vision/mission/core values and media source metadata; `tests/unit/service-catalog.test.ts` verifies that services provided by both campuses appear once; `tests/unit/leadership-contact.test.ts` covers active, vacant, missing-phone, inactive and campus-separation cases; `tests/e2e/public-site.spec.ts` checks public routes, redirects, official links, schedule and identity content, auth screens, campus directions, mobile navigation and the campus-separated leadership page.
