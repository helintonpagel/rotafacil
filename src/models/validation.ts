import { Decimal } from "decimal.js";

export function optionalText(value: unknown, field: string, maxLength?: number): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw new TypeError(`${field} deve ser um texto.`);
  }

  const text = value.trim();
  if (maxLength !== undefined && Array.from(text).length > maxLength) {
    throw new RangeError(`${field} deve possuir no máximo ${maxLength} caracteres.`);
  }
  return text || null;
}

export function requiredText(value: unknown, field: string, maxLength?: number): string {
  const text = optionalText(value, field, maxLength);

  if (text === null) {
    throw new TypeError(`Informe o campo ${field}.`);
  }

  return text;
}

export function positiveInteger(value: unknown, field: string): number {
  if (typeof value !== "number" || Number.isNaN(value)) {
    throw new TypeError(`${field} deve ser um número.`);
  }

  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError(`${field} deve ser um número inteiro positivo.`);
  }

  return value;
}

export function positiveNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${field} deve ser um número válido.`);
  }

  if (value <= 0) {
    throw new RangeError(`${field} deve ser superior a zero.`);
  }

  return value;
}

export function nonNegativeNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${field} deve ser um número válido.`);
  }

  if (value < 0) {
    throw new RangeError(`${field} deve ser maior ou igual a zero.`);
  }

  return value;
}

export function validDate(value: unknown, field: string): Date {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throw new TypeError(`${field} deve ser uma data válida.`);
  }

  return new Date(value.getTime());
}

export function enumValue<T extends Record<string, string>>(enumObject: T, value: unknown, field: string): T[keyof T] {
  const allowed = Object.values(enumObject);

  if (typeof value !== "string" || !allowed.includes(value)) {
    throw new TypeError(`${field} inválido.`);
  }

  return value as T[keyof T];
}

export function validId(value: unknown, field: string): number {
  const id = positiveInteger(value, field);
  if (id > 2_147_483_647) throw new RangeError(`${field} excede o limite de INT.`);
  return id;
}

function checkDecimal(value: number, field: string, max: number, scale: number): number {
  if (value > max) throw new RangeError(`${field} não pode exceder ${max}.`);
  if (new Decimal(value).decimalPlaces() > scale) {
    throw new RangeError(`${field} deve possuir no máximo ${scale} casas decimais.`);
  }
  return value;
}

export function validWeight(value: unknown): number {
  return checkDecimal(positiveNumber(value, "peso"), "peso", 9_999_999.999, 3);
}

export function validMoney(value: unknown, field: string): number {
  return checkDecimal(nonNegativeNumber(value, field), field, 9_999_999_999.99, 2);
}
