import { Decimal } from "decimal.js";
import type { DeliveryInput, DeliveryQuote, DeliveryStrategy } from "./DeliveryStrategy.js";
import { endOfWeekday, roundFreight, validateDeliveryInput } from "./calculations.js";

export class StandardDeliveryStrategy implements DeliveryStrategy {
  calculate(input: DeliveryInput): DeliveryQuote {
    const { weightKg, declaredValue, createdAt } = validateDeliveryInput(input);
    const total = new Decimal(3).times(weightKg).plus(10).plus(new Decimal(declaredValue).times("0.01"));

    return { freight: roundFreight(total), estimatedDeliveryAt: endOfWeekday(createdAt, 5) };
  }
}
