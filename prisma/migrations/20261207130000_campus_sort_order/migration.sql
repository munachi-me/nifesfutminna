-- Establish the platform-wide campus order: GK (Gidan Kwano), then Bosso.
ALTER TABLE "Campus" ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;

UPDATE "Campus" SET "sortOrder" = 1 WHERE "key" = 'GK';
UPDATE "Campus" SET "sortOrder" = 2 WHERE "key" = 'BOSSO';
