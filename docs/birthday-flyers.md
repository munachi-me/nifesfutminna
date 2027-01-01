# Birthday flyer generator

Birthday flyers are rendered on the server with **Sharp** and **opentype.js**. The
generator is deterministic. It uses no generative AI, no image-generation API and
no Gemini key. Nothing in this feature needs an environment variable beyond the
existing database, storage and `CRON_SECRET` settings.

## Template images

| File | Use |
| --- | --- |
| `assets/birthday-templates/january.png` | **Clean background.** This is the only image drawn on. |
| `assets/birthday-templates/january-reference.png` | **Measurement only.** It carries placeholder text and is never used as a background. |
| `assets/birthday-templates/fonts/` | Locally stored font files (no system fonts). |

Both January images are **2611 × 3264 px**. The clean template is the source of
truth for every coordinate. The reference is used only to measure the date,
name, family, message and photograph slots, then those measurements are checked
against the clean image.

The clean template still has a chroma-green rectangle inside the gold frame.
That is a keying guide, not part of the design. The renderer flood-fills the
green area, removes the anti-aliased green fringe, and masks the photograph to
the opening so no green reaches the output and the gold frame stays intact.

## Layout and content

The flyer draws only these variable elements onto the clean template:

- **Date** `DD•MM` (top-right), with DD in pink and the separator and MM in black. No year is drawn.
- **Celebrant photo** inside the gold frame opening. A profile photograph is required; generation fails with `MISSING_PROFILE_PHOTO` if there is none.
- **Full name** centred below the frame, in the display font.
- **Family name**: `<FAMILY> FAMILY` in pink, bold Poppins.
- **Birthday message** centred and wrapped inside the rounded rectangle.

Everything else (NIFES logo, white background, pink ribbons, gold frame, birthday
heading, rounded rectangle and the permanent tagline) comes from the clean
template and is not redrawn. A test checks that the tagline pixels are identical
to the template.

## Fonts

| Role | File | Used for |
| --- | --- | --- |
| display | `BarlowCondensed-SemiBold.ttf` | date and name |
| family | `Poppins-Bold.ttf` | family name |
| body | `Poppins-Regular.ttf` | birthday message (400) |

**Barlow Condensed SemiBold is the selected display font.** It is bundled under
the SIL Open Font License (`OFL-BarlowCondensed.txt`). Fixture Condensed is a
commercial font and is not included. It remains a possible future upgrade only
if a licensed file is supplied and the layout is re-checked. To switch later:

1. Add the `.otf` (for example `FixtureCondensed-Bold.otf`) to `assets/birthday-templates/fonts/`.
2. Set `fonts.display.file` in `src/modules/birthdays/flyer/templates/january.ts`.
3. Bump `configVersion` so cached flyers are regenerated, then check the layout visually.

Text is converted to SVG paths with opentype.js. Rendering does not depend on
fonts installed on Vercel, the host or a browser.

## Positioning configuration

All positions live in `src/modules/birthdays/flyer/templates/<month>.ts`, in
**native clean-template pixels**. The renderer scales them to the 1080 px output
width, so the configuration never needs to know the output resolution. The
schema is defined in `src/modules/birthdays/flyer/template-config.ts`. It covers:

- `canvas`: native size of the clean image. The renderer refuses any other size, so a wrong or re-exported template cannot silently break the layout.
- `photo.seed` and `photo.expectedBounds`: a point inside the photo opening and its measured bounds. Rendering fails if the opening drifts beyond `tolerance`.
- `date`, `name`, `family`, `message`: each has a `box` (the area the text must stay in), a font role, `maxSize`/`minSize`, `maxLines`, `lineHeight` and colours.
- `configVersion`: bump this when coordinates or typography change.

Text fitting, in order: use the largest size that fits, wrapping up to
`maxLines`; then shrink to `minSize`; then truncate with an ellipsis as a last
resort. Text never draws outside its box. A long name wraps before it is shrunk
to an unreadable single line.

### How the January reference was used

1. Read the native dimensions of both PNGs (`2611 × 3264`).
2. Measure the reference's top-right date slot, inner photo opening, name line, family line and rounded message rectangle.
3. Compare those measurements with the clean template's matching regions.
4. Put the numeric boxes in `templates/january.ts`.
5. Detect the clean template's chroma-green opening at render time and check it against `photo.expectedBounds` within the configured tolerance.
6. Render a sample, inspect it against both supplied images, then adjust the config and bump `configVersion`.

The reference image is never opened by the renderer. Only `cleanAsset` is passed
to Sharp.

## Monthly template selection

Selection is deterministic and does not depend on the order templates are
registered. `selectFlyerTemplate(month)` in
`src/modules/birthdays/flyer/template-registry.ts` returns the requested month,
the month of the template actually selected, whether it is a fallback, and the
complete selected configuration.

Priority:

1. The birthday month's own template, when configured.
2. Otherwise the closest preceding configured month.
3. If no preceding month is configured, keep searching backwards with calendar
   wraparound from January to December.
4. Return `null` / `TEMPLATE_UNAVAILABLE` only when the registry contains no
   usable template at all.

The shipped registry currently contains January only, so every other month
uses January as a fallback. Adding February changes March–December to February
until a closer template is registered; adding September moves September onward
to September.

| Registry | February birthday | March birthday | December birthday |
|---|---|---|---|
| January | January | January | January |
| January, February | February | February | February |
| January, February, September | February | February | September |

The selected template is used as one complete configuration: clean background,
reference measurements, photo opening and mask, date position, name position,
family position, message position, fonts, colours and layout. The renderer never
combines one month's background with another month's coordinates.

A fallback changes only the visual template. The flyer still draws the
celebrant's actual birthday day and month, full registered name, current family
name, existing birthday message and existing profile photograph.

The selected template ID, `configVersion` and template month are included in the
flyer cache identity together with the real birthday day and month. A flyer
rendered with January's template for a February birthday therefore does not
match a flyer rendered after February's own template is added.

Template availability in the member interface means that at least one usable
template exists. An unavailable message is shown only when the registry is
empty, not when a fallback can be used. Existing occurrences that still carry a
stale `TEMPLATE_UNAVAILABLE` error are labelled "Needs regeneration" in the
admin view.

## Adding a new month

1. Add `assets/birthday-templates/<month>.png` (clean background) and, optionally, `<month>-reference.png` (measurement only).
2. Measure the photo opening and text boxes from the reference, and check them against the clean image.
3. Create `src/modules/birthdays/flyer/templates/<month>.ts` exporting a `FlyerTemplateConfig` whose `month` matches the registry key.
4. Register it in `FLYER_TEMPLATE_REGISTRY` in `template-registry.ts`.
5. Run the tests and inspect a rendered sample. `validateFlyerTemplateRegistry` rejects a config registered under the wrong month.
6. Re-run the selection tests. The new month automatically becomes the preferred template for its own birthdays and for later months until a closer template is added. No service change is needed.

## Rendering pipeline

1. Authenticate and authorise the request (`getBirthdayFlyerAccess`).
2. Read the celebrant's data from the database (name, family, profile photo, birthday day and month, the editable message). Client input is never trusted.
3. Select the exact birthday month's template, otherwise the nearest preceding configured month with calendar wraparound. Stop with `TEMPLATE_UNAVAILABLE` only when the registry is empty.
4. Load the clean template, resize it to 1080 px wide, locate the photo opening by flood fill, remove the green fringe, check its bounds, and paint it white in the cached background.
5. Validate the profile photo (non-empty, ≤ 10 MB, ≤ 40 MP, JPEG/PNG/WebP only), fit it to the opening, and mask it to the opening's exact shape.
6. Draw the date, name, family and message as SVG paths from the local fonts.
7. Composite the layers in order: clean background, masked photo, text.
8. Encode a high-quality PNG, check the output dimensions, upload to Cloudinary (`BIRTHDAY_FLYER` category, public or private depending on publication eligibility) and save the record.

The API also converts a stored flyer to JPG on request for the existing JPG
download action.

## Retention and cleanup

- A flyer is valid until the **next Nigerian midnight** (`flyerExpiresAt = nextLagosMidnight(generatedAt)`). A flyer generated at 23:59 WAT expires one minute later at 00:00 WAT; it is not a rolling 24-hour window.
- A live flyer (`READY`, attached and before expiry) is reused. It is regenerated only when the profile photo, family name, message, selected template (ID, `configVersion` and month), template settings, birthday day or month changes, or when it has expired.
- Expired flyers are never served. Public visitors get a 404. The owner or an administrator triggers a fresh render.
- `GET /api/cron/maintenance` (protected by `Authorization: Bearer $CRON_SECRET`) calls `runBirthdayFlyerCleanup`. For each expired flyer it:
  1. deletes the Cloudinary asset, then its `StoredFile` record;
  2. only then clears the occurrence's flyer reference;
  3. if the remote delete fails, keeps the record and its expiry, and retries on the next run.
- Only `BIRTHDAY_FLYER` files can be deleted. Templates and profile photos are never touched.
- Cleanup does nothing when storage is not configured, so records are never dropped while assets might still exist.
- Migration `20261227120000_birthday_flyer_retention` adds `flyerExpiresAt`. Migration `20261228120000_birthday_notes_calendar_expiry` backfills existing flyers to the next Lagos midnight and adds birthday notes plus notification expiry. The older `20261226130000_birthday_flyer_retention` history entry is a no-op compatibility marker because production applied the same column under that original timestamp.

## Concurrency and rate limits

- Only one render per member runs at a time. The occurrence is claimed atomically (`GENERATING`), and a claim older than 5 minutes is treated as stale.
- Each member is capped at 6 renders per 10 minutes (in-memory rate limit). Reuse of a live flyer does not count.
- The flyer endpoint is limited to 120 requests per minute per client IP.

## Privacy

The flyer and its metadata use only: full name, profile photo, birthday day and
month, current family name and the birthday message. Birth year, phone number,
email, matric number, campus, unit and designation are not drawn on the flyer.
Private flyers are stored with `PRIVATE` visibility and served only through the
authenticated route.

## Deployment checklist

- Bundled assets: `next.config.ts` sets `outputFileTracingIncludes` so `assets/birthday-templates/**` ships with every function. Verify this on the first Vercel preview build.
- Run `prisma migrate deploy` for `20261227120000_birthday_flyer_retention`.
- Cloudinary must be configured. Without it, flyers cannot be uploaded and the cleanup job does nothing.
- `CRON_SECRET` must be set so the maintenance route runs.
- Barlow Condensed SemiBold is confirmed as the display font. No Gemini key is required or read.

## Testing

- `tests/unit/birthday-flyer.test.ts`: exact and fallback registry selection, empty-registry message, geometry, font glyphs and wrapping, template dimensions, photo validation, required photo, 1080×1350 PNG/JPEG output, exact tagline pixels, zero residual chroma green, photo kept inside the frame opening, actual birthday month under a fallback, selected-template geometry, and long name/message fitting.
- `tests/unit/flyer-template-selection.test.ts`: exact-month selection, nearest-previous fallback, multiple templates, calendar wraparound, only-January and only-later-month registries, empty registry, invalid months, registration-order independence, selection after adding a template, registry integrity and cache invalidation.
- `tests/unit/birthday-flyer-retention.test.ts`: next-midnight expiry, live-flyer rules, ordering of Cloudinary delete before record clear, retry on failure, and refusal to delete non-flyer files.
- `tests/integration/birthday-celebration.test.ts`: publication, storage failure, February fallback generation (manual and automatic), member fallback availability, metadata/download URLs, public/self/admin access, cross-campus denial, popup claim-once and publication scope (requires Postgres; runs in CI).
