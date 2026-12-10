import { Router } from "express";
import { bookEventHandler } from "../controllers/bookingController.js";
import {
  addSeatsHandler,
  createEventHandler,
  deleteEventHandler,
  listEventsHandler,
  searchEventsHandler,
  updateEventHandler,
} from "../controllers/eventController.js";
import { authenticate, requireAdmin } from "../middleware/auth.js";

export const eventRouter = Router();

eventRouter.post("/", authenticate, requireAdmin, createEventHandler);
eventRouter.get("/", authenticate, listEventsHandler);
eventRouter.get("/search", authenticate, searchEventsHandler);
eventRouter.put("/:id", authenticate, requireAdmin, updateEventHandler);
eventRouter.delete("/:id", authenticate, requireAdmin, deleteEventHandler);
eventRouter.post("/:id/book", authenticate, bookEventHandler);
eventRouter.post("/:id/add-seats", authenticate, requireAdmin, addSeatsHandler);
