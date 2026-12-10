import type { RequestHandler } from "express";
import { BadRequestError, UnauthorizedError } from "../errors/AppError.js";
import {
  bookTickets,
  bookTicketsSchema,
  cancelBooking,
  getMyBookings,
} from "../services/bookingService.js";

function parseId(raw: string | string[] | undefined, label: string): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new BadRequestError(`Invalid ${label} ID`);
  }
  return id;
}

export const bookEventHandler: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new UnauthorizedError("Authentication is required");
  }
  const eventId = parseId(req.params["id"], "event");
  const { tickets } = bookTicketsSchema.parse(req.body);
  const booking = await bookTickets(req.user.userId, eventId, tickets);
  res.status(201).json({ booking });
};

export const myBookingsHandler: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new UnauthorizedError("Authentication is required");
  }
  const bookings = await getMyBookings(req.user.userId);
  res.status(200).json({ bookings });
};

export const cancelBookingHandler: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new UnauthorizedError("Authentication is required");
  }
  const bookingId = parseId(req.params["id"], "booking");
  const booking = await cancelBooking(req.user.userId, bookingId);
  res.status(200).json({ booking });
};
