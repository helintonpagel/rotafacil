import { DeliveryMode } from "../models/DeliveryMode.js";
import { ShipmentStatus } from "../models/ShipmentStatus.js";
import type { ShipmentState } from "./ShipmentState.js";

export class PendingState implements ShipmentState {
  readonly status = ShipmentStatus.PENDING;

  getAllowedNextStatuses(mode: DeliveryMode): readonly ShipmentStatus[] {
    const next = mode === DeliveryMode.PICKUP ? ShipmentStatus.DELIVERED : ShipmentStatus.IN_TRANSIT;
    return [next, ShipmentStatus.CANCELLED];
  }
}
