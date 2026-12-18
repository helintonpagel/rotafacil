import { ShipmentStatus } from "../models/ShipmentStatus.js";
import { FinalState } from "./FinalState.js";
import { InTransitState } from "./InTransitState.js";
import { PendingState } from "./PendingState.js";
import type { ShipmentState } from "./ShipmentState.js";

// Cada objeto é compartilhado. Apenas Shipment altera a referência ao estado atual.
export const shipmentStates: Readonly<Record<ShipmentStatus, ShipmentState>> = Object.freeze({
  [ShipmentStatus.PENDING]: Object.freeze(new PendingState()),
  [ShipmentStatus.IN_TRANSIT]: Object.freeze(new InTransitState()),
  [ShipmentStatus.DELIVERED]: Object.freeze(new FinalState(ShipmentStatus.DELIVERED)),
  [ShipmentStatus.CANCELLED]: Object.freeze(new FinalState(ShipmentStatus.CANCELLED)),
});
