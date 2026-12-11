export interface EventRecord {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  endsAt: string;
  salesStartsAt: string;
  salesEndsAt: string;
  ticketPrice: string | number;
  totalSeats: number;
  availableSeats: number;
  createdAt: string;
  updatedAt: string;
}

export interface EventPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface EventListResult {
  events: EventRecord[];
  pagination: EventPagination;
}

export type EventLifecycleFilter = "ALL" | "UPCOMING" | "ONGOING" | "PAST";
export type EventAvailabilityFilter = "ALL" | "AVAILABLE" | "SOLD_OUT";

export interface EventListFilters {
  search?: string;
  category?: string;
  minPrice?: string;
  maxPrice?: string;
  eventStatus?: EventLifecycleFilter;
  availability?: EventAvailabilityFilter;
}

export interface EventWritePayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  endsAt: string;
  salesStartsAt: string;
  salesEndsAt: string;
  ticketPrice: number;
  availableSeats: number;
}

export type EventUpdatePayload = Omit<EventWritePayload, "availableSeats">;
