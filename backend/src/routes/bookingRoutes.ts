import { Router } from "express";
import {
  cancelBookingHandler,
  myBookingsHandler,
} from "../controllers/bookingController.js";
import { authenticate } from "../middleware/auth.js";

export const bookingRouter = Router();

bookingRouter.get("/me", authenticate, myBookingsHandler);
bookingRouter.post("/:id/cancel", authenticate, cancelBookingHandler);
