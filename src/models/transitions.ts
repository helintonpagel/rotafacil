import { shipmentStates } from "../states/shipmentStates.js";
import type { DeliveryMode } from "./DeliveryMode.js";
import { ShipmentStatus } from "./ShipmentStatus.js";
import { enumValue } from "./validation.js";

// O histórico conhece o status anterior, sem precisar reconstruir a encomenda.
export function allowedTransitionsFor(
  deliveryMode: DeliveryMode,
  currentStatus: ShipmentStatus,
): readonly ShipmentStatus[] {
  const status = enumValue(ShipmentStatus, currentStatus, "status anterior");
  return shipmentStates[status].getAllowedNextStatuses(deliveryMode);
}
