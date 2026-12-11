import { bookingRepository } from "./booking.repository.js";
import type {
  BookingCancellationInput,
  BookingCreateInput,
} from "./booking.schema.js";

export const bookingService = {
  create(userId: string, input: BookingCreateInput) {
    return bookingRepository.create(userId, input);
  },

  listForUser(userId: string) {
    return bookingRepository.findForUser(userId);
  },

  cancel(
    userId: string,
    bookingId: string,
    quantity: BookingCancellationInput["quantity"],
  ) {
    return bookingRepository.cancel(userId, bookingId, quantity);
  },
};
