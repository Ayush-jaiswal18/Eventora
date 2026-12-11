import type { EventRecord } from "./event.types";

export type EventLifecycleStatus = "UPCOMING" | "ONGOING" | "PAST";

export function getEventLifecycleStatus(
  event: Pick<EventRecord, "startsAt" | "endsAt">,
  now: number,
): EventLifecycleStatus {
  if (now < new Date(event.startsAt).getTime()) {
    return "UPCOMING";
  }
  if (now < new Date(event.endsAt).getTime()) {
    return "ONGOING";
  }
  return "PAST";
}
