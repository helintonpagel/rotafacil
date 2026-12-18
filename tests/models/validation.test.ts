import assert from "node:assert/strict";
import { test } from "node:test";
import { DeliveryMode } from "../../src/models/DeliveryMode.js";
import {
  enumValue,
  nonNegativeNumber,
  optionalText,
  positiveInteger,
  positiveNumber,
  requiredText,
  validDate,
} from "../../src/models/validation.js";

test("optionalText normaliza texto e retorna null para ausente ou em branco", () => {
  assert.equal(optionalText(undefined, "campo"), null);
  assert.equal(optionalText(null, "campo"), null);
  assert.equal(optionalText("   ", "campo"), null);
  assert.equal(optionalText("  texto  ", "campo"), "texto");
});

test("optionalText rejeita valores não textuais", () => {
  for (const invalid of [123, true, {}, []]) {
    assert.throws(() => optionalText(invalid, "campo"), TypeError);
  }
});

test("requiredText exige texto não vazio e remove espaços nas extremidades", () => {
  assert.equal(requiredText(" valor ", "campo"), "valor");

  for (const invalid of [undefined, null, "", "   ", 42]) {
    assert.throws(() => requiredText(invalid, "campo"), TypeError);
  }
});

test("positiveInteger aceita inteiros seguros positivos e rejeita demais valores", () => {
  assert.equal(positiveInteger(1, "id"), 1);
  assert.equal(positiveInteger(Number.MAX_SAFE_INTEGER, "id"), Number.MAX_SAFE_INTEGER);

  for (const invalid of ["1", null, undefined, NaN]) {
    assert.throws(() => positiveInteger(invalid, "id"), TypeError);
  }

  for (const invalid of [0, -1, 1.5, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => positiveInteger(invalid, "id"), RangeError);
  }
});

test("positiveNumber aceita números finitos maiores que zero", () => {
  assert.equal(positiveNumber(0.01, "peso"), 0.01);
  assert.equal(positiveNumber(10, "peso"), 10);

  for (const invalid of ["10", null, NaN, Infinity, -Infinity]) {
    assert.throws(() => positiveNumber(invalid, "peso"), TypeError);
  }

  for (const invalid of [0, -0.01, -5]) {
    assert.throws(() => positiveNumber(invalid, "peso"), RangeError);
  }
});

test("nonNegativeNumber aceita zero e positivos finitos", () => {
  assert.equal(nonNegativeNumber(0, "valor"), 0);
  assert.equal(nonNegativeNumber(15.5, "valor"), 15.5);

  for (const invalid of ["0", undefined, NaN, Infinity, -Infinity]) {
    assert.throws(() => nonNegativeNumber(invalid, "valor"), TypeError);
  }

  for (const invalid of [-0.01, -100]) {
    assert.throws(() => nonNegativeNumber(invalid, "valor"), RangeError);
  }
});

test("validDate retorna uma cópia defensiva e rejeita datas inválidas", () => {
  const original = new Date("2026-12-18T12:00:00Z");
  const copy = validDate(original, "data");

  assert.notEqual(copy, original);
  assert.deepEqual(copy, original);

  original.setTime(0);
  assert.equal(copy.toISOString(), "2026-12-18T12:00:00.000Z");

  for (const invalid of [new Date(NaN), "2026-12-18", 123456, null, undefined]) {
    assert.throws(() => validDate(invalid, "data"), TypeError);
  }
});

test("enumValue aceita apenas valores declarados no enum", () => {
  assert.equal(enumValue(DeliveryMode, "STANDARD", "modalidade"), DeliveryMode.STANDARD);
  assert.equal(enumValue(DeliveryMode, "EXPRESS", "modalidade"), DeliveryMode.EXPRESS);
  assert.equal(enumValue(DeliveryMode, "PICKUP", "modalidade"), DeliveryMode.PICKUP);

  for (const invalid of ["standard", "INVALID", "", null, 1]) {
    assert.throws(() => enumValue(DeliveryMode, invalid, "modalidade"), TypeError);
  }
});
