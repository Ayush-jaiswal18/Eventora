import { Router } from "express";
import { getCurrentUser, signin, signup } from "./auth.controller.js";
import { signinSchema, signupSchema } from "./auth.schema.js";
import { authenticate } from "../../middleware/auth.middleware.js";
import { validateRequest } from "../../middleware/validate.middleware.js";

const router = Router();

router.post("/signup", validateRequest(signupSchema), signup);
router.post("/signin", validateRequest(signinSchema), signin);
router.get("/me", authenticate, getCurrentUser);

export default router;
