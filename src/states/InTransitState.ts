import { DeliveryMode } from "../models/DeliveryMode.js";
import { ShipmentStatus } from "../models/ShipmentStatus.js";
import type { ShipmentState } from "./ShipmentState.js";

export class InTransitState implements ShipmentState {
  readonly status = ShipmentStatus.IN_TRANSIT;

  getAllowedNextStatuses(mode: DeliveryMode): readonly ShipmentStatus[] {
    return mode === DeliveryMode.PICKUP ? [] : [ShipmentStatus.DELIVERED];
  }
}
