import { Notification } from "../models/Notification.js";
import { ShipmentEvent } from "../models/ShipmentEvent.js";
import type { ShipmentStatus } from "../models/ShipmentStatus.js";

export interface ShipmentEventRow {
  readonly id: number;
  readonly shipment_id: number;
  readonly previous_status: ShipmentStatus | null;
  readonly resulting_status: ShipmentStatus;
  readonly occurred_at: Date | string;
}

export interface ShipmentHistoryRow {
  readonly event_id: number;
  readonly shipment_id: number;
  readonly previous_status: ShipmentStatus | null;
  readonly resulting_status: ShipmentStatus;
  readonly occurred_at: Date | string;
  readonly notification_id: number | null;
  readonly customer_id: number;
  readonly notification_message: string | null;
  readonly notification_generated_at: Date | string | null;
}

export interface ShipmentHistoryEntry {
  readonly event: ShipmentEvent;
  readonly notification: Notification | null;
}

export interface ShipmentEventPersistence {
  readonly shipment_id: number;
  readonly previous_status: ShipmentStatus | null;
  readonly resulting_status: ShipmentStatus;
  readonly occurred_at: Date;
}

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

export class ShipmentEventMapper {
  static toDomain(row: ShipmentEventRow): ShipmentEvent {
    return ShipmentEvent.reconstitute({
      id: row.id,
      shipmentId: row.shipment_id,
      previousStatus: row.previous_status,
      resultingStatus: row.resulting_status,
      occurredAt: toDate(row.occurred_at),
    });
  }

  static toHistoryEntry(row: ShipmentHistoryRow): ShipmentHistoryEntry {
    const event = ShipmentEvent.reconstitute({
      id: row.event_id,
      shipmentId: row.shipment_id,
      previousStatus: row.previous_status,
      resultingStatus: row.resulting_status,
      occurredAt: toDate(row.occurred_at),
    });

    const notification =
      row.notification_id !== null && row.notification_message !== null && row.notification_generated_at !== null
        ? Notification.reconstitute({
            id: row.notification_id,
            eventId: row.event_id,
            customerId: row.customer_id,
            message: row.notification_message,
            generatedAt: toDate(row.notification_generated_at),
          })
        : null;

    return { event, notification };
  }

  static toPersistence(event: ShipmentEvent): ShipmentEventPersistence {
    return {
      shipment_id: event.shipmentId,
      previous_status: event.previousStatus,
      resulting_status: event.resultingStatus,
      occurred_at: event.occurredAt,
    };
  }
}
