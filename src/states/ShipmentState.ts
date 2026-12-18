import type { DeliveryMode } from "../models/DeliveryMode.js";
import type { ShipmentStatus } from "../models/ShipmentStatus.js";

export interface ShipmentState {
  readonly status: ShipmentStatus;
  getAllowedNextStatuses(mode: DeliveryMode): readonly ShipmentStatus[];
}
