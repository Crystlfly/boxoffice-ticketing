import type { RequestHandler } from "express";
import { BadRequestError } from "../errors/AppError.js";
import {
  addSeats,
  addSeatsSchema,
  createEvent,
  createEventSchema,
  deleteEvent,
  listUpcomingEvents,
  searchEvents,
  updateEvent,
  updateEventSchema,
} from "../services/eventService.js";

function parseId(raw: string | string[] | undefined): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new BadRequestError("Invalid event ID");
  }
  return id;
}

export const createEventHandler: RequestHandler = async (req, res) => {
  const input = createEventSchema.parse(req.body);
  const event = await createEvent(input);
  res.status(201).json({ event });
};

export const listEventsHandler: RequestHandler = async (_req, res) => {
  const events = await listUpcomingEvents();
  res.status(200).json({ events });
};

export const searchEventsHandler: RequestHandler = async (req, res) => {
  const { name, venue, category, startDate, endDate, minPrice, maxPrice } =
    req.query;
  const events = await searchEvents({
    name: typeof name === "string" ? name : undefined,
    venue: typeof venue === "string" ? venue : undefined,
    category: typeof category === "string" ? category : undefined,
    startDate: typeof startDate === "string" ? startDate : undefined,
    endDate: typeof endDate === "string" ? endDate : undefined,
    minPrice: typeof minPrice === "string" ? minPrice : undefined,
    maxPrice: typeof maxPrice === "string" ? maxPrice : undefined,
  });
  res.status(200).json({ events });
};

export const updateEventHandler: RequestHandler = async (req, res) => {
  const eventId = parseId(req.params["id"]);
  const input = updateEventSchema.parse(req.body);
  const event = await updateEvent(eventId, input);
  res.status(200).json({ event });
};

export const deleteEventHandler: RequestHandler = async (req, res) => {
  const eventId = parseId(req.params["id"]);
  await deleteEvent(eventId);
  res.status(200).json({ message: "Event deleted" });
};

export const addSeatsHandler: RequestHandler = async (req, res) => {
  const eventId = parseId(req.params["id"]);
  const { seats } = addSeatsSchema.parse(req.body);
  const event = await addSeats(eventId, seats);
  res.status(200).json({ event });
};
