import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware.js";
import { requireRoles } from "../../middleware/role.middleware.js";
import { validateRequest } from "../../middleware/validate.middleware.js";
import {
  createEvent,
  deleteEvent,
  getEvent,
  listEvents,
  updateEvent,
} from "./event.controller.js";
import {
  eventCreationSchema,
  eventIdSchema,
  eventListSchema,
  eventUpdateSchema,
} from "./event.schema.js";

const router = Router();

router.get("/", validateRequest(eventListSchema), listEvents);
router.get("/:id", validateRequest(eventIdSchema), getEvent);
router.post(
  "/",
  authenticate,
  requireRoles("ADMIN"),
  validateRequest(eventCreationSchema),
  createEvent,
);
router.patch(
  "/:id",
  authenticate,
  requireRoles("ADMIN"),
  validateRequest(eventUpdateSchema),
  updateEvent,
);
router.delete(
  "/:id",
  authenticate,
  requireRoles("ADMIN"),
  validateRequest(eventIdSchema),
  deleteEvent,
);

export default router;
