# Birthday flyer generator

Birthday flyers are rendered on the server with **Sharp** and **opentype.js**. The
generator is deterministic. It uses no generative AI, no image-generation API and
no Gemini key. Nothing in this feature needs an environment variable beyond the
existing database, storage and `CRON_SECRET` settings.

## Template images

| File | Use |
| --- | --- |
| `assets/birthday-templates/january.png` | **Clean background.** This is the image every flyer is drawn on. |
| `assets/birthday-templates/january-reference.png` | **Measurement only.** It has placeholder text and must never be used as a background. |
| `assets/birthday-templates/fonts/` | Locally stored font files (no system fonts). |

Both January images are 2611 × 3264 px. The clean template is the source of truth
for every coordinate.

## Layout and content

The flyer draws the following dynamic content onto the clean template:

- **Date** `DD•MM` (top-right), with DD in pink and the separator and MM in black.
- **Celebrant photo** inside the gold frame's photo opening, masked to the opening so it never covers the frame.
- **Full name** centred below the frame.
- **Family name**: `<FAMILY> FAMILY` in pink, bold.
- **Birthday message** centred and wrapped inside the rounded rectangle.

Everything else (NIFES logo, heading, ribbons, frame, rounded rectangle and the
permanent tagline) comes from the clean template and is not redrawn. A test checks
that the tagline pixels are identical to the template.

## Fonts

| Role | File | Used for |
| --- | --- | --- |
| display | `Poppins-Bold.ttf` | date and name **(stand-in)** |
| family | `Poppins-Bold.ttf` | family name |
| body | `Poppins-Regular.ttf` | birthday message (400) |

**Fixture Condensed is not yet installed.** It is a commercial Sudtipos font and
the licensed file is not in the repository. Poppins Bold stands in for the
"display" role. To switch to Fixture Condensed once it is licensed:

1. Add the `.otf` (for example `FixtureCondensed-Bold.otf`) to `assets/birthday-templates/fonts/`.
2. Set `fonts.display.file` in `src/modules/birthdays/flyer/templates/january.ts`.
3. Bump `configVersion` so cached flyers are regenerated, then check the layout visually.

## Positioning configuration

All positions live in `src/modules/birthdays/flyer/templates/<month>.ts`, in
**native clean-template pixels**. The renderer scales them to the 1080 px output
width, so you never need to think about output resolution. The schema is defined
in `src/modules/birthdays/flyer/template-config.ts`. It covers:

- `canvas`: native size of the clean image (the renderer refuses any other size).
- `photo.seed` and `photo.expectedBounds`: a point inside the photo opening and its measured bounds. Rendering fails if the opening drifts beyond `tolerance`, which protects against a wrong or re-exported template.
- `date`, `name`, `family`, `message`: each has a `box` (the area the text must stay in), a font role, `maxSize`/`minSize`, `maxLines`, `lineHeight` and colours.
- `configVersion`: bump this when coordinates or typography change.

Text fitting, in order: shrink the font to `minSize`, then wrap up to `maxLines`,
then truncate with an ellipsis. Text never draws outside its box.

## Monthly template selection

Each birthday uses one template. The selection is made by `selectFlyerTemplate(month)`
in `src/modules/birthdays/flyer/template-registry.ts`, and every caller uses that
single function.

1. **Exact month.** If the birthday's month has its own template, use it.
2. **Nearest preceding month.** Otherwise, use the closest earlier month that has a template.
3. **Calendar wraparound.** If no earlier month has one, keep searching backwards through the year (January wraps to December) until a template is found.
4. **No templates.** Only an empty registry yields no template. In that case the birthday is marked `SKIPPED` with `TEMPLATE_UNAVAILABLE`.

The result says which month was requested, which template month was used, and whether
it was a fallback. The order of registration does not matter. Selection depends only on
the calendar.

With only January configured, every birthday month uses January. If February is later added,
February birthdays use February, and March and April birthdays also use February. December
uses February too, unless a later template exists. If September is added, September to
December use September, and January and February are unchanged.

**What changes with a fallback:** only the background and its positioning, photo and typography configuration.
The flyer always shows the celebrant's real birthday day and month, full name, current family name,
birthday message and profile photo. The selected template is used as one complete configuration, and
its background is never combined with another month's coordinates.

## Adding a new month

1. Add `assets/birthday-templates/<month>.png` (clean background) and, optionally, `<month>-reference.png` (measurement only).
2. Measure the photo opening and text boxes from the reference, and check them against the clean image.
3. Create `src/modules/birthdays/flyer/templates/<month>.ts` exporting a `FlyerTemplateConfig` whose `month` matches the registry key.
4. Register it in `FLYER_TEMPLATE_REGISTRY` in `template-registry.ts`.
5. Run the tests. `validateFlyerTemplateRegistry` rejects a config registered under the wrong month, and the selection tests cover the new month's neighbours.

Adding a month changes which birthdays use which template, according to the rules above. Flyers
rendered before the change are regenerated automatically, because the template ID and
`configVersion` are part of their cache identity.

## Rendering pipeline

1. Authenticate and authorise the request (`getBirthdayFlyerAccess`).
2. Read the celebrant's data from the database (name, family, profile photo, birthday day and month, the editable message). Client input is never trusted.
3. Select the template for the birthday month (exact, then nearest preceding, with wraparound). Stop with `TEMPLATE_UNAVAILABLE` only when the registry is empty.
4. Load the clean template, resize it to 1080 px wide, locate the photo opening by flood fill, check its bounds, and paint it white in the cached background.
5. Validate the profile photo (size ≤ 10 MB, ≤ 40 MP, JPEG/PNG/WebP only), fit it to the opening, and mask it to the opening's exact shape.
6. Draw the text as SVG paths from the local fonts, then composite the layers: background, masked photo, text.
7. Encode a JPEG (default download) or PNG, check the output dimensions, upload to Cloudinary (`BIRTHDAY_FLYER` category) and save the record.

## Retention and cleanup

- A flyer is valid for **exactly 24 hours after successful generation** (`flyerExpiresAt = generatedAt + 24h`). It is not tied to midnight or the birthday.
- A live flyer (`READY`, attached and before expiry) is reused. It is regenerated only when the profile photo, family name, message, selected template (ID, `configVersion` and its month), template settings, birthday day or month changes, or when it has expired. The cache key is stored in the existing `flyerProfileHash` column, so no migration is needed.
- Expired flyers are never served. Public visitors get a 404. The owner or an administrator triggers a fresh render.
- `GET /api/cron/maintenance` (protected by `Authorization: Bearer $CRON_SECRET`) calls `runBirthdayFlyerCleanup`. For each expired flyer it:
  1. deletes the Cloudinary asset, then its `StoredFile` record;
  2. only then clears the occurrence's flyer reference;
  3. if the remote delete fails, keeps the record and its expiry, and retries on the next run.
- Only `BIRTHDAY_FLYER` files can be deleted. Templates and profile photos are never touched.
- Cleanup does nothing when storage is not configured, so records are never dropped while assets might still exist.
- Migration `20261227120000_birthday_flyer_retention` adds `flyerExpiresAt` and backfills existing flyers as generation time + 24 hours. Old flyers therefore expire on the next cleanup run.

## Concurrency and rate limits

- Only one render per member runs at a time. The occurrence is claimed atomically (`GENERATING`), and a claim older than 5 minutes is treated as stale.
- Each member is capped at 6 renders per 10 minutes (in-memory rate limit). Reuse of a live flyer does not count.
- The flyer endpoint is limited to 120 requests per minute per client IP.

## Privacy

The flyer and its metadata use only: full name, profile photo, birthday day and
month, current family name and the birthday message. Birth year, phone number,
email, matric number, campus, unit and designation are not used.

## Deployment checklist

- Bundled assets: `next.config.ts` sets `outputFileTracingIncludes` so `assets/birthday-templates/**` ships with every function. Verify this on the first Vercel preview build.
- Run `prisma migrate deploy` for `20261227120000_birthday_flyer_retention`.
- Cloudinary must be configured. Without it, flyers cannot be uploaded and the cleanup job does nothing.
- `CRON_SECRET` must be set so the maintenance route runs.
- Confirm the Fixture Condensed licence status before go-live (see Fonts).

## Testing

- `tests/unit/birthday-flyer.test.ts`: settings and cache key, registry and missing-month handling, box geometry, font glyphs and wrapping, template dimensions, photo validation, 1080×1350 JPEG/PNG output, exact tagline pixels, photo kept inside the frame opening, long name and message fitting.
- `tests/unit/flyer-template-selection.test.ts`: exact-month, nearest-preceding and wraparound selection, adding and removing months, invalid months, empty registry, registration-order independence, cache identity, and fallback rendering that keeps the real birthday and uses the selected template's own coordinates.
- `tests/integration/birthday-celebration.test.ts`: publication of a February birthday through the January fallback (requires Postgres; runs in CI).
- `tests/unit/birthday-flyer-retention.test.ts`: exact 24-hour expiry, live-flyer rules, ordering of Cloudinary delete before record clear, retry on failure, and refusal to delete non-flyer files.
