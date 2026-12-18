import type { DeliveryInput, DeliveryQuote, DeliveryStrategy } from "./DeliveryStrategy.js";
import { validateDeliveryInput } from "./calculations.js";

export class PickupDeliveryStrategy implements DeliveryStrategy {
  calculate(input: DeliveryInput): DeliveryQuote {
    const { createdAt } = validateDeliveryInput(input);

    return { freight: 0, estimatedDeliveryAt: createdAt };
  }
}
