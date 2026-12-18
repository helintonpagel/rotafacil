import { Notification } from "../models/Notification.js";

export interface NotificationRow {
  readonly id: number;
  readonly event_id: number;
  readonly customer_id: number;
  readonly message: string;
  readonly generated_at: Date | string;
}

export interface NotificationPersistence {
  readonly event_id: number;
  readonly message: string;
  readonly generated_at: Date;
}

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

export class NotificationMapper {
  static toDomain(row: NotificationRow): Notification {
    return Notification.reconstitute({
      id: row.id,
      eventId: row.event_id,
      customerId: row.customer_id,
      message: row.message,
      generatedAt: toDate(row.generated_at),
    });
  }

  static toPersistence(notification: Notification): NotificationPersistence {
    return {
      event_id: notification.eventId,
      message: notification.message,
      generated_at: notification.generatedAt,
    };
  }
}
