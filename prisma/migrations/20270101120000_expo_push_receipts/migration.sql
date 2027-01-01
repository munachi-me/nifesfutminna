-- Expo returns a ticket for each accepted push. Persist the ticket briefly so
-- the maintenance job can fetch receipts and disable tokens that Expo reports
-- as unregistered or otherwise invalid.
ALTER TABLE "PushDevice" ADD COLUMN "expoTicketId" TEXT;
ALTER TABLE "PushDevice" ADD COLUMN "expoTicketAt" TIMESTAMP(3);

CREATE INDEX "PushDevice_expoTicketAt_idx" ON "PushDevice"("expoTicketAt");
