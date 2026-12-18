import type { ShipmentStatus } from "../models/ShipmentStatus.js";
import type { ShipmentState } from "./ShipmentState.js";

type FinalStatus = ShipmentStatus.DELIVERED | ShipmentStatus.CANCELLED;

export class FinalState implements ShipmentState {
  readonly status: FinalStatus;

  constructor(status: FinalStatus) {
    this.status = status;
  }

  getAllowedNextStatuses(): readonly ShipmentStatus[] {
    return [];
  }
}
