import type { Shipment } from "../models/Shipment.js";
import type { ShipmentEvent } from "../models/ShipmentEvent.js";

export interface ShipmentEventContext<TTx = unknown> {
  readonly shipment: Pick<Shipment, "id" | "code" | "customerId" | "deliveryMode" | "status">;
  readonly event: ShipmentEvent;
  readonly transaction: TTx;
}

export interface ShipmentObserver<TTx = unknown> {
  update(context: ShipmentEventContext<TTx>): Promise<void> | void;
}
