import { z } from 'zod';
import { BOOKING_STATUSES } from '../models/Booking';
import { MAX_BOOKING_HOURS, SLOT_MS } from '../utils/slots';
import { isoDateTime, objectId, pagination } from './common';

export const createBookingSchema = z
  .object({
    resource: objectId,
    start: isoDateTime,
    end: isoDateTime,
    purpose: z.string().trim().min(3).max(300),
  })
  .superRefine((value, ctx) => {
    // If a date failed to parse, its own error is already reported
    if (!(value.start instanceof Date) || !(value.end instanceof Date)) return;
    const start = value.start.getTime();
    const end = value.end.getTime();
    if (end <= start) {
      ctx.addIssue({ code: 'custom', path: ['end'], message: 'End must be after start' });
      return;
    }
    if (start % SLOT_MS !== 0 || end % SLOT_MS !== 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['start'],
        message: 'Times must be on 30-minute marks (10:00, 10:30, ...)',
      });
    }
    if (end - start > MAX_BOOKING_HOURS * 60 * 60 * 1000) {
      ctx.addIssue({ code: 'custom', path: ['end'], message: `A booking can be at most ${MAX_BOOKING_HOURS} hours` });
    }
  });

export const rejectSchema = z.object({
  note: z.string().trim().min(3).max(500),
});

export const availabilityQuery = z.object({
  from: isoDateTime.optional(),
  to: isoDateTime.optional(),
});

export const listBookingsQuery = z.object({
  status: z.enum(BOOKING_STATUSES).optional(),
  resource: objectId.optional(),
  from: isoDateTime.optional(),
  to: isoDateTime.optional(),
  ...pagination,
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type ListBookingsQuery = z.infer<typeof listBookingsQuery>;
