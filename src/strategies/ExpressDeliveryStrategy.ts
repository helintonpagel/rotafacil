import { Decimal } from "decimal.js";
import type { DeliveryInput, DeliveryQuote, DeliveryStrategy } from "./DeliveryStrategy.js";
import { endOfWeekday, roundFreight, validateDeliveryInput } from "./calculations.js";

export class ExpressDeliveryStrategy implements DeliveryStrategy {
  calculate(input: DeliveryInput): DeliveryQuote {
    const { weightKg, declaredValue, createdAt } = validateDeliveryInput(input);
    const total = new Decimal(7).times(weightKg).plus(20).plus(new Decimal(declaredValue).times("0.02")).plus(5);

    return { freight: roundFreight(total), estimatedDeliveryAt: endOfWeekday(createdAt, 1) };
  }
}
