import apiClient from "../../api/apiClient";
import type { BookingRecord } from "./booking.types";

interface ApiResponse<T> {
  success: true;
  data: T;
}

interface BookingResponse {
  booking: BookingRecord;
}

interface BookingsResponse {
  bookings: BookingRecord[];
}

export const bookingService = {
  async create(eventId: string, quantity: number): Promise<BookingRecord> {
    const response = await apiClient.post<ApiResponse<BookingResponse>>(
      "/bookings",
      { eventId, quantity },
    );
    return response.data.data.booking;
  },

  async listMine(): Promise<BookingRecord[]> {
    const response = await apiClient.get<ApiResponse<BookingsResponse>>(
      "/bookings/my",
    );
    return response.data.data.bookings;
  },

  async cancel(id: string, quantity?: number): Promise<BookingRecord> {
    const response = await apiClient.patch<ApiResponse<BookingResponse>>(
      `/bookings/${id}/cancel`,
      quantity === undefined ? undefined : { quantity },
    );
    return response.data.data.booking;
  },
};
