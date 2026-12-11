import type { EventRecord } from "./event.types";

export type TicketSalesStatus =
  | "UPCOMING"
  | "OPEN"
  | "CLOSED"
  | "SOLD OUT";

export function getTicketSalesStatus(
  event: Pick<
    EventRecord,
    "availableSeats" | "salesStartsAt" | "salesEndsAt"
  >,
  now: number,
): TicketSalesStatus {
  if (event.availableSeats <= 0) {
    return "SOLD OUT";
  }
  if (now < new Date(event.salesStartsAt).getTime()) {
    return "UPCOMING";
  }
  if (now >= new Date(event.salesEndsAt).getTime()) {
    return "CLOSED";
  }
  return "OPEN";
}
