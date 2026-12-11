export type BookingStatus = "CONFIRMED" | "CANCELLED";

export interface BookingEvent {
  id: string;
  eventCode: string;
  name: string;
  startsAt: string;
  venue: string;
}

export interface BookingRecord {
  id: string;
  eventId: string;
  quantity: number;
  cancelledQuantity: number;
  ticketPrice: string | number;
  totalPrice: string | number;
  status: BookingStatus;
  createdAt: string;
  cancelledAt?: string | null;
  event: BookingEvent;
}
