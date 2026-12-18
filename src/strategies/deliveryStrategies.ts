import { DeliveryMode } from "../models/DeliveryMode.js";
import type { DeliveryStrategy } from "./DeliveryStrategy.js";
import { StandardDeliveryStrategy } from "./StandardDeliveryStrategy.js";
import { ExpressDeliveryStrategy } from "./ExpressDeliveryStrategy.js";
import { PickupDeliveryStrategy } from "./PickupDeliveryStrategy.js";

export const deliveryStrategies: Readonly<Record<DeliveryMode, DeliveryStrategy>> = Object.freeze({
  [DeliveryMode.STANDARD]: new StandardDeliveryStrategy(),
  [DeliveryMode.EXPRESS]: new ExpressDeliveryStrategy(),
  [DeliveryMode.PICKUP]: new PickupDeliveryStrategy(),
});
