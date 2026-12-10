import { z } from "zod";
import type { Prisma } from "../../generated/prisma/client.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../errors/AppError.js";
import { prisma } from "../lib/prisma.js";

const futureDateSchema = z.coerce
  .date()
  .refine((d) => d.getTime() > Date.now(), {
    message: "dateTime must be in the future",
  });

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(1, "eventCode is required"),
  name: z.string().trim().min(1, "name is required"),
  venue: z.string().trim().min(1, "venue is required"),
  category: z.string().trim().min(1, "category is required"),
  dateTime: futureDateSchema,
  ticketPrice: z.number().min(0, "ticketPrice must be >= 0"),
  seatsAvailable: z
    .number()
    .int("seatsAvailable must be an integer")
    .min(1, "seatsAvailable must be >= 1"),
});

export const updateEventSchema = z.object({
  eventCode: z.string().trim().min(1).optional(),
  name: z.string().trim().min(1).optional(),
  venue: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  dateTime: futureDateSchema.optional(),
  ticketPrice: z.number().min(0).optional(),
  seatsAvailable: z.number().int().min(1).optional(),
});

export const addSeatsSchema = z.object({
  seats: z
    .number()
    .int("seats must be an integer")
    .min(1, "seats must be >= 1"),
});

export interface SearchEventsQuery {
  name?: string | undefined;
  venue?: string | undefined;
  category?: string | undefined;
  startDate?: string | undefined;
  endDate?: string | undefined;
  minPrice?: string | undefined;
  maxPrice?: string | undefined;
}

export async function createEvent(input: z.infer<typeof createEventSchema>) {
  const existing = await prisma.event.findUnique({
    where: { eventCode: input.eventCode },
  });
  if (existing) {
    throw new ConflictError("An event with this eventCode already exists");
  }

  return prisma.event.create({
    data: {
      eventCode: input.eventCode,
      name: input.name,
      venue: input.venue,
      category: input.category,
      dateTime: input.dateTime,
      ticketPrice: input.ticketPrice,
      seatsAvailable: input.seatsAvailable,
    },
  });
}

export async function listUpcomingEvents() {
  return prisma.event.findMany({
    where: {
      dateTime: {
        gt: new Date(),
      },
    },
    orderBy: {
      dateTime: "asc",
    },
  });
}

export async function searchEvents(query: SearchEventsQuery) {
  const where: Prisma.EventWhereInput = {};

  if (query.name) {
    where.name = { contains: query.name };
  }
  if (query.venue) {
    where.venue = { contains: query.venue };
  }
  if (query.category) {
    where.category = { contains: query.category };
  }

  if (query.startDate || query.endDate) {
    where.dateTime = {};
    if (query.startDate) {
      const start = new Date(query.startDate);
      if (Number.isNaN(start.getTime())) {
        throw new BadRequestError("Invalid startDate");
      }
      where.dateTime.gte = start;
    }
    if (query.endDate) {
      const end = new Date(query.endDate);
      if (Number.isNaN(end.getTime())) {
        throw new BadRequestError("Invalid endDate");
      }
      where.dateTime.lte = end;
    }
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    where.ticketPrice = {};
    if (query.minPrice !== undefined) {
      const min = Number(query.minPrice);
      if (Number.isNaN(min)) {
        throw new BadRequestError("Invalid minPrice");
      }
      where.ticketPrice.gte = min;
    }
    if (query.maxPrice !== undefined) {
      const max = Number(query.maxPrice);
      if (Number.isNaN(max)) {
        throw new BadRequestError("Invalid maxPrice");
      }
      where.ticketPrice.lte = max;
    }
  }

  return prisma.event.findMany({
    where,
    orderBy: {
      dateTime: "asc",
    },
  });
}

export async function updateEvent(
  eventId: number,
  input: z.infer<typeof updateEventSchema>,
) {
  const existing = await prisma.event.findUnique({ where: { id: eventId } });
  if (!existing) {
    throw new NotFoundError("Event not found");
  }

  if (input.eventCode && input.eventCode !== existing.eventCode) {
    const dup = await prisma.event.findUnique({
      where: { eventCode: input.eventCode },
    });
    if (dup) {
      throw new ConflictError("An event with this eventCode already exists");
    }
  }

  const data: Prisma.EventUpdateInput = {};
  if (input.eventCode !== undefined) data.eventCode = input.eventCode;
  if (input.name !== undefined) data.name = input.name;
  if (input.venue !== undefined) data.venue = input.venue;
  if (input.category !== undefined) data.category = input.category;
  if (input.dateTime !== undefined) data.dateTime = input.dateTime;
  if (input.ticketPrice !== undefined) data.ticketPrice = input.ticketPrice;
  if (input.seatsAvailable !== undefined) {
    data.seatsAvailable = input.seatsAvailable;
  }

  return prisma.event.update({
    where: { id: eventId },
    data,
  });
}

export async function deleteEvent(eventId: number) {
  const existing = await prisma.event.findUnique({ where: { id: eventId } });
  if (!existing) {
    throw new NotFoundError("Event not found");
  }

  await prisma.event.delete({ where: { id: eventId } });
}

export async function addSeats(eventId: number, seats: number) {
  const existing = await prisma.event.findUnique({ where: { id: eventId } });
  if (!existing) {
    throw new NotFoundError("Event not found");
  }

  return prisma.event.update({
    where: { id: eventId },
    data: {
      seatsAvailable: {
        increment: seats,
      },
    },
  });
}
