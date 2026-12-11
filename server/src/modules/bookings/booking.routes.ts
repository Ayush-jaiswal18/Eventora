import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware.js";
import { validateRequest } from "../../middleware/validate.middleware.js";
import {
  cancelBooking,
  createBooking,
  listMyBookings,
} from "./booking.controller.js";
import {
  bookingCancellationSchema,
  bookingCreationSchema,
} from "./booking.schema.js";

const router = Router();

router.use(authenticate);
router.post("/", validateRequest(bookingCreationSchema), createBooking);
router.get("/my", listMyBookings);
router.patch(
  "/:id/cancel",
  validateRequest(bookingCancellationSchema),
  cancelBooking,
);

export default router;
