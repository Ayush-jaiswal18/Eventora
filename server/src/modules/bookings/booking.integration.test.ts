import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { BookingStatus, UserRole } from "../../generated/prisma/enums.js";
import request from "supertest";
import app from "../../app.js";
import { JWT_ISSUER } from "../../config/jwt.js";
import { prisma } from "../../config/prisma.js";

const originalJwtSecret = process.env.JWT_SECRET;
const jwtSecret = "booking-tests-only-signing-secret-with-32-bytes";
const fixturePrefix = `booking-test-${randomUUID()}`;
const fixtureEmails = new Set<string>();
const fixtureEventIds = new Set<string>();
let userToken = "";
let otherUserToken = "";
let ownerUserId = "";

async function createUser(name: string) {
  const email = `${fixturePrefix}-${name}-${randomUUID()}@example.test`;
  fixtureEmails.add(email);
  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: await bcrypt.hash(randomUUID(), 4),
      role: UserRole.USER,
    },
    select: { id: true },
  });
  return user;
}

async function createEvent(
  availableSeats: number,
  startsAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
  salesStartsAt?: Date,
  salesEndsAt?: Date,
) {
  const salesEnd = salesEndsAt ?? new Date(startsAt.getTime() - 1_000);
  const salesStart =
    salesStartsAt ??
    new Date(
      Math.min(
        Date.now() - 60 * 60 * 1_000,
        salesEnd.getTime() - 1_000,
      ),
    );
  const event = await prisma.event.create({
    data: {
      eventCode: `${fixturePrefix}-${randomUUID()}`,
      name: "Booking Test Event",
      venue: "Booking Test Venue",
      category: "Testing",
      startsAt,
      endsAt: new Date(startsAt.getTime() + 2 * 60 * 60 * 1000),
      salesStartsAt: salesStart,
      salesEndsAt: salesEnd,
      ticketPrice: 15.75,
      totalSeats: availableSeats,
      availableSeats,
    },
  });
  fixtureEventIds.add(event.id);
  return event;
}

function createToken(id: string): string {
  return jwt.sign({ role: UserRole.USER }, jwtSecret, {
    algorithm: "HS256",
    expiresIn: "1h",
    issuer: JWT_ISSUER,
    subject: id,
  });
}

function book(eventId: string, quantity: number, token = userToken) {
  return request(app)
    .post("/api/v1/bookings")
    .set("Authorization", `Bearer ${token}`)
    .send({ eventId, quantity });
}

describe("bookings API", () => {
  beforeAll(async () => {
    process.env.JWT_SECRET = jwtSecret;
    await prisma.$connect();

    const user = await createUser("owner");
    const otherUser = await createUser("other");
    ownerUserId = user.id;
    userToken = createToken(user.id);
    otherUserToken = createToken(otherUser.id);
  });

  afterAll(async () => {
    try {
      if (fixtureEventIds.size > 0) {
        await prisma.booking.deleteMany({
          where: { eventId: { in: [...fixtureEventIds] } },
        });
        await prisma.event.deleteMany({
          where: { id: { in: [...fixtureEventIds] } },
        });
      }
      if (fixtureEmails.size > 0) {
        await prisma.user.deleteMany({
          where: { email: { in: [...fixtureEmails] } },
        });
      }
    } finally {
      await prisma.$disconnect();
      if (originalJwtSecret === undefined) {
        delete process.env.JWT_SECRET;
      } else {
        process.env.JWT_SECRET = originalJwtSecret;
      }
    }
  });

  it("books tickets, snapshots the price, and lists only the user's bookings", async () => {
    const event = await createEvent(5);
    const response = await book(event.id, 2);

    expect(response.status).toBe(201);
    expect(response.body.data.booking).toMatchObject({
      eventId: event.id,
      quantity: 2,
      status: BookingStatus.CONFIRMED,
    });
    expect(Number(response.body.data.booking.totalPrice)).toBe(31.5);
    expect(response.body.data.booking).not.toHaveProperty("user");

    await prisma.event.update({
      where: { id: event.id },
      data: { ticketPrice: 99 },
    });
    const storedBooking = await prisma.booking.findUniqueOrThrow({
      where: { id: response.body.data.booking.id },
    });
    expect(Number(storedBooking.totalPrice)).toBe(31.5);

    const bookings = await request(app)
      .get("/api/v1/bookings/my")
      .set("Authorization", `Bearer ${userToken}`);
    expect(bookings.status).toBe(200);
    expect(bookings.body.data.bookings).toHaveLength(1);

    const updatedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(updatedEvent.availableSeats).toBe(3);
  });

  it("rejects bookings when there are not enough seats", async () => {
    const event = await createEvent(1);
    const response = await book(event.id, 2);

    expect(response.status).toBe(409);
    const unchangedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(unchangedEvent.availableSeats).toBe(1);
  });

  it("does not allow bookings for events that have already started", async () => {
    const event = await createEvent(
      3,
      new Date(Date.now() - 2 * 60 * 60 * 1000),
    );
    const response = await book(event.id, 1);

    expect(response.status).toBe(409);
    expect(response.body.error.message).toMatch(/closed|started|start/i);
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
        .availableSeats,
    ).toBe(3);
  });

  it("allows booking only during the scheduled sales window", async () => {
    const now = Date.now();
    const startsAt = new Date(now + 24 * 60 * 60 * 1000);
    const beforeOpen = await createEvent(
      3,
      startsAt,
      new Date(now + 60 * 60 * 1000),
      new Date(now + 2 * 60 * 60 * 1000),
    );
    const beforeOpenResponse = await book(beforeOpen.id, 1);
    expect(beforeOpenResponse.status).toBe(409);
    expect(beforeOpenResponse.body.error.message).toMatch(/not opened/i);

    const afterClose = await createEvent(
      3,
      startsAt,
      new Date(now - 2 * 60 * 60 * 1000),
      new Date(now - 1_000),
    );
    const afterCloseResponse = await book(afterClose.id, 1);
    expect(afterCloseResponse.status).toBe(409);
    expect(afterCloseResponse.body.error.message).toMatch(/closed/i);

    const open = await createEvent(3);
    const openResponse = await book(open.id, 1);
    expect(openResponse.status).toBe(201);
  });

  it("rejects a second booking after the final available seat is sold", async () => {
    const event = await createEvent(1);
    const first = await book(event.id, 1);
    const soldOut = await book(event.id, 1);

    expect(first.status).toBe(201);
    expect(soldOut.status).toBe(409);
    expect(soldOut.body.error.message).toMatch(/seats/i);
  });

  it("rejects non-integer or sub-one ticket quantities", async () => {
    const event = await createEvent(3);
    const fractional = await book(event.id, 1.5);
    const zero = await book(event.id, 0);

    expect(fractional.status).toBe(400);
    expect(zero.status).toBe(400);
  });

  it("prevents overbooking under concurrent requests", async () => {
    const event = await createEvent(5);
    const responses = await Promise.all([
      book(event.id, 4),
      book(event.id, 4),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([
      201, 409,
    ]);
    const [remainingSeats, confirmedBookings] = await Promise.all([
      prisma.event.findUniqueOrThrow({
        where: { id: event.id },
        select: { availableSeats: true },
      }),
      prisma.booking.findMany({
        where: { eventId: event.id, status: BookingStatus.CONFIRMED },
      }),
    ]);
    expect(remainingSeats.availableSeats).toBe(1);
    expect(confirmedBookings.reduce((sum, booking) => sum + booking.quantity, 0))
      .toBe(4);
  });

  it("cancels a booking and returns its seats", async () => {
    const event = await createEvent(4);
    const bookingResponse = await book(event.id, 2);
    const bookingId = bookingResponse.body.data.booking.id as string;
    const cancellation = await request(app)
      .patch(`/api/v1/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${userToken}`);

    expect(bookingResponse.status).toBe(201);
    expect(cancellation.status).toBe(200);
    expect(cancellation.body.data.booking.status).toBe(BookingStatus.CANCELLED);
    expect(cancellation.body.data.booking.quantity).toBe(0);
    expect(cancellation.body.data.booking.cancelledQuantity).toBe(2);
    expect(Number(cancellation.body.data.booking.totalPrice)).toBe(0);
    const updatedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(updatedEvent.availableSeats).toBe(4);
  });

  it("partially cancels tickets using the stored ticket price", async () => {
    const event = await createEvent(10);
    const bookingResponse = await book(event.id, 10);
    const bookingId = bookingResponse.body.data.booking.id as string;
    await prisma.event.update({
      where: { id: event.id },
      data: { ticketPrice: 99 },
    });

    const partial = await request(app)
      .patch(`/api/v1/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ quantity: 3 });

    expect(partial.status).toBe(200);
    expect(partial.body.data.booking).toMatchObject({
      quantity: 7,
      cancelledQuantity: 3,
      status: BookingStatus.CONFIRMED,
      ticketPrice: "15.75",
    });
    expect(Number(partial.body.data.booking.totalPrice)).toBe(110.25);
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
        .availableSeats,
    ).toBe(3);

    const remainder = await request(app)
      .patch(`/api/v1/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ quantity: 7 });

    expect(remainder.status).toBe(200);
    expect(remainder.body.data.booking).toMatchObject({
      quantity: 0,
      cancelledQuantity: 10,
      status: BookingStatus.CANCELLED,
    });
    expect(Number(remainder.body.data.booking.totalPrice)).toBe(0);
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
        .availableSeats,
    ).toBe(10);
  });

  it("rejects zero, fractional, and excessive cancellation quantities", async () => {
    const event = await createEvent(5);
    const bookingResponse = await book(event.id, 3);
    const bookingId = bookingResponse.body.data.booking.id as string;

    const zero = await request(app)
      .patch(`/api/v1/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ quantity: 0 });
    const fractional = await request(app)
      .patch(`/api/v1/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ quantity: 1.5 });
    const excessive = await request(app)
      .patch(`/api/v1/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ quantity: 4 });

    expect(zero.status).toBe(400);
    expect(fractional.status).toBe(400);
    expect(excessive.status).toBe(400);
  });

  it("allows only one concurrent partial cancellation to use the same remaining quantity", async () => {
    const event = await createEvent(5);
    const bookingResponse = await book(event.id, 5);
    const bookingId = bookingResponse.body.data.booking.id as string;
    const cancelThree = () =>
      request(app)
        .patch(`/api/v1/bookings/${bookingId}/cancel`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ quantity: 3 });

    const results = await Promise.all([cancelThree(), cancelThree()]);
    const statuses = results.map((result) => result.status);
    expect(statuses.filter((status) => status === 200)).toHaveLength(1);
    expect(statuses.filter((status) => status === 400 || status === 409))
      .toHaveLength(1);

    const booking = await prisma.booking.findUniqueOrThrow({
      where: { id: bookingId },
    });
    const updatedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(booking.quantity).toBe(2);
    expect(booking.cancelledQuantity).toBe(3);
    expect(updatedEvent.availableSeats).toBe(3);
  });

  it("does not allow cancellation after an event starts", async () => {
    const startsAt = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const event = await createEvent(5, startsAt);
    await prisma.event.update({
      where: { id: event.id },
      data: { availableSeats: 4 },
    });
    const booking = await prisma.booking.create({
      data: {
        userId: ownerUserId,
        eventId: event.id,
        quantity: 1,
        ticketPrice: 15.75,
        totalPrice: 15.75,
      },
    });
    const response = await request(app)
      .patch(`/api/v1/bookings/${booking.id}/cancel`)
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(409);
  });

  it("prevents duplicate cancellation", async () => {
    const event = await createEvent(2);
    const bookingResponse = await book(event.id, 1);
    const bookingId = bookingResponse.body.data.booking.id as string;
    const first = await request(app)
      .patch(`/api/v1/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${userToken}`);
    const second = await request(app)
      .patch(`/api/v1/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${userToken}`);

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    const updatedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(updatedEvent.availableSeats).toBe(2);
  });

  it("hides and prevents cancellation of another user's booking", async () => {
    const event = await createEvent(2);
    const bookingResponse = await book(event.id, 1);
    const bookingId = bookingResponse.body.data.booking.id as string;
    const otherBookings = await request(app)
      .get("/api/v1/bookings/my")
      .set("Authorization", `Bearer ${otherUserToken}`);
    const cancellation = await request(app)
      .patch(`/api/v1/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${otherUserToken}`);

    expect(otherBookings.status).toBe(200);
    expect(otherBookings.body.data.bookings).toHaveLength(0);
    expect(cancellation.status).toBe(404);
  });

  it("requires authentication to create a booking", async () => {
    const event = await createEvent(2);
    const response = await request(app)
      .post("/api/v1/bookings")
      .send({ eventId: event.id, quantity: 1 });

    expect(response.status).toBe(401);
  });
});
