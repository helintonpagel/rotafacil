import type { DeliveryMode } from "../models/DeliveryMode.js";
import type { ShipmentStatus } from "../models/ShipmentStatus.js";
import type { ShipmentEventContext, ShipmentObserver } from "./ShipmentObserver.js";

export interface AuditEntry {
  readonly shipmentCode: string;
  readonly deliveryMode: DeliveryMode;
  readonly previousStatus: ShipmentStatus | null;
  readonly resultingStatus: ShipmentStatus;
  readonly occurredAt: string;
}

export type AuditSink<TTx = unknown> = (entry: AuditEntry, transaction: TTx) => Promise<void> | void;

export class AuditLogObserver<TTx = unknown> implements ShipmentObserver<TTx> {
  readonly #sink: AuditSink<TTx>;

  constructor(sink: AuditSink<TTx>) {
    this.#sink = sink;
  }

  async update({ shipment, event, transaction }: ShipmentEventContext<TTx>): Promise<void> {
    const entry: AuditEntry = Object.freeze({
      shipmentCode: shipment.code,
      deliveryMode: shipment.deliveryMode,
      previousStatus: event.previousStatus,
      resultingStatus: event.resultingStatus,
      occurredAt: event.occurredAt.toISOString(),
    });

    await this.#sink(entry, transaction);
  }
}
