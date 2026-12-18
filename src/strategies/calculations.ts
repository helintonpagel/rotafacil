import { Decimal } from "decimal.js";
import type { DeliveryInput } from "./DeliveryStrategy.js";
import { validMoney, validWeight, validDate } from "../models/validation.js";

export function validateDeliveryInput(input: DeliveryInput): DeliveryInput {
  return {
    weightKg: validWeight(input.weightKg),
    declaredValue: validMoney(input.declaredValue, "valor declarado"),
    createdAt: validDate(input.createdAt, "data de criação"),
  };
}

// Somente o total é arredondado. Os valores de entrada estão em reais e kg.
export function roundFreight(total: Decimal): number {
  const rounded = total.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  if (rounded.isNegative() || !rounded.times(100).lte(Number.MAX_SAFE_INTEGER) || !rounded.equals(rounded.toNumber())) {
    throw new RangeError("Frete fora da precisão monetária suportada.");
  }

  return rounded.toNumber();
}

// O processo usa TZ=America/Sao_Paulo. Os feriados são contados.
export function endOfWeekday(createdAt: Date, days: number): Date {
  if (!Number.isSafeInteger(days) || days < 0) {
    throw new RangeError("Quantidade de dias deve ser um inteiro não negativo.");
  }

  const date = validDate(createdAt, "data de criação");
  let remainingDays = days;

  while (remainingDays > 0) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 0 && date.getDay() !== 6) {
      remainingDays--;
    }
  }

  date.setHours(23, 59, 59, 0);

  return date;
}
