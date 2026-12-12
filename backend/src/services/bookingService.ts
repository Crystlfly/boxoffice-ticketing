import { z } from "zod";
import { BookingStatus } from "../../generated/prisma/enums.js";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../errors/AppError.js";
import { prisma } from "../lib/prisma.js";

export const bookTicketsSchema = z.object({
  tickets: z
    .number()
    .int("tickets must be an integer")
    .min(1, "tickets must be >= 1"),
});

export async function bookTickets(
  userId: number,
  eventId: number,
  tickets: number,
) {
  return prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event) {
      throw new NotFoundError("Event not found");
    }

    if (event.dateTime.getTime() <= Date.now()) {
      throw new BadRequestError("Cannot book tickets for a past event");
    }

    const updated = await tx.event.updateMany({
      where: {
        id: eventId,
        seatsAvailable: {
          gte: tickets,
        },
      },
      data: {
        seatsAvailable: {
          decrement: tickets,
        },
      },
    });

    if (updated.count === 0) {
      throw new BadRequestError("Not enough seats available");
    }

    try {
      return await tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice: event.ticketPrice * tickets,
          status: BookingStatus.CONFIRMED,
        },
      });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === "P2003") {
        throw new UnauthorizedError("Session user no longer exists; please log in again");
      }
      throw err;
    }
  });
}

export async function getMyBookings(userId: number) {
  return prisma.booking.findMany({
    where: { userId },
    include: {
      event: true,
    },
    orderBy: {
      bookedAt: "desc",
    },
  });
}

export async function cancelBooking(userId: number, bookingId: number) {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { event: true },
    });

    if (!booking) {
      throw new NotFoundError("Booking not found");
    }

    if (booking.userId !== userId) {
      throw new ForbiddenError("You can only cancel your own bookings");
    }

    if (booking.status === BookingStatus.CANCELLED) {
      throw new BadRequestError("Booking is already cancelled");
    }

    if (booking.event.dateTime.getTime() <= Date.now()) {
      throw new BadRequestError(
        "Cannot cancel booking after the event has started",
      );
    }

    const cancelled = await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: BookingStatus.CANCELLED,
      },
    });

    await tx.event.update({
      where: { id: booking.eventId },
      data: {
        seatsAvailable: {
          increment: booking.tickets,
        },
      },
    });

    return cancelled;
  });
}
