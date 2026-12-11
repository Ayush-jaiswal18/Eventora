-- Add and backfill sales windows without changing existing event dates.
ALTER TABLE "Event"
ADD COLUMN "salesStartsAt" TIMESTAMPTZ(3),
ADD COLUMN "salesEndsAt" TIMESTAMPTZ(3);

UPDATE "Event"
SET
    "salesStartsAt" = LEAST("createdAt", "startsAt" - INTERVAL '2 milliseconds'),
    "salesEndsAt" = "startsAt" - INTERVAL '1 millisecond';

ALTER TABLE "Event"
ALTER COLUMN "salesStartsAt" SET NOT NULL,
ALTER COLUMN "salesEndsAt" SET NOT NULL;

-- Retain the original ticket price on each booking for exact partial repricing.
ALTER TABLE "Booking"
ADD COLUMN "ticketPrice" DECIMAL(10,2),
ADD COLUMN "cancelledQuantity" INTEGER NOT NULL DEFAULT 0;

UPDATE "Booking"
SET "ticketPrice" = ROUND("totalPrice" / "quantity", 2);

ALTER TABLE "Booking"
ALTER COLUMN "ticketPrice" SET NOT NULL,
DROP CONSTRAINT "Booking_quantity_check",
ADD CONSTRAINT "Booking_quantity_check" CHECK ("quantity" >= 0),
ADD CONSTRAINT "Booking_cancelledQuantity_check" CHECK ("cancelledQuantity" >= 0),
ADD CONSTRAINT "Booking_ticketPrice_check" CHECK ("ticketPrice" >= 0);

-- Preserve canceled ticket counts while making quantity represent remaining tickets.
UPDATE "Booking"
SET
    "cancelledQuantity" = "quantity",
    "quantity" = 0,
    "totalPrice" = 0
WHERE "status" = 'CANCELLED';

ALTER TABLE "Booking"
ADD CONSTRAINT "Booking_originalQuantity_check" CHECK (
    "quantity" + "cancelledQuantity" >= 1
),
ADD CONSTRAINT "Booking_status_quantity_check" CHECK (
    ("status" = 'CONFIRMED' AND "quantity" > 0)
    OR ("status" = 'CANCELLED' AND "quantity" = 0)
);
