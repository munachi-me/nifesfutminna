# Reporting and exports

Reports use the same server-side authorization as the admin pages. Exporting never bypasses campus, unit, family or gender scope.

## Formats

| Format | Renderer | Notes |
|---|---|---|
| CSV | Pure UTF-8 renderer | Quoted cells, formula injection neutralised, BOM for Excel compatibility |
| XLSX | ExcelJS | Styled heading row, wrapped text, frozen header, formula-safe text |
| PDF | pdf-lib (embedded Helvetica) | Cover block with report title, requester, scope and date range; rows and pagination |

Dependencies: `exceljs`, `pdf-lib`.

## Dataset types

`members`, `attendance`, `programs`, `announcements`, `audit`, `emails`, `files`, `leadership`, `services`, `units`, `families`, `cleanup-jobs`, `deleted-members`.

Unit and family exports use one row per campus group and repeat the campus column. Summaries count nine unit types and five family cohorts across the campuses in scope. `cleanup-jobs`, `deleted-members`, `emails` and `audit` require Super Administrator or a system-scoped audit permission. Member contact columns are omitted or masked unless the actor holds the separate contact permission. Gender-scoped roles only export their permitted records.

## Access

All links use `/api/exports/[type]?format=csv|xlsx|pdf`. The route:

1. Resolves the real admin actor.
2. Calls the dataset builder, which repeats the scope checks.
3. Builds the dataset with a maximum row guard.
4. Renders the file.
5. Writes an `report.export` audit event with the type, format and row count.

Browser routes additionally hide links the actor cannot use. That is UX only; the route remains authoritative.

## Adding a dataset

1. Extend `EXPORT_TYPES` and `ExportType`.
2. Add a builder in `export-data.service.ts` that calls an authorized service or a scope-checked Prisma query.
3. Add an entry in the renderer's title and summary map.
4. Add a negative authorization test.
5. Run `npx tsc --noEmit`, `npm run lint`, `npm test` and `npm run build`.
