import assert from "node:assert/strict";
import { test } from "node:test";
import { Decimal } from "decimal.js";
import { DeliveryMode } from "../../src/models/DeliveryMode.js";
import { endOfWeekday, roundFreight } from "../../src/strategies/calculations.js";
import { deliveryStrategies } from "../../src/strategies/deliveryStrategies.js";

process.env.TZ = "America/Sao_Paulo";

const createdAt = new Date("2026-12-18T23:30:00.250-03:00");
const input = { weightKg: 2, declaredValue: 100, createdAt };

for (const [mode, freight, deadline] of [
  [DeliveryMode.STANDARD, 17, "2026-12-25T23:59:59-03:00"],
  [DeliveryMode.EXPRESS, 41, "2026-12-21T23:59:59-03:00"],
  [DeliveryMode.PICKUP, 0, "2026-12-18T23:30:00.250-03:00"],
] as const) {
  test(`${mode} calcula o frete e a previsão sem alterar a data recebida`, () => {
    const quote = deliveryStrategies[mode].calculate(input);

    assert.equal(quote.freight, freight);
    assert.deepEqual(quote.estimatedDeliveryAt, new Date(deadline));
    assert.notEqual(quote.estimatedDeliveryAt, createdAt);
    assert.equal(createdAt.toISOString(), "2026-12-19T02:30:00.250Z");
  });
}

test("conta apenas segunda a sexta, pulando fins de semana e contando feriados", () => {
  const cases = [
    // Quarta -> +1 dia útil (quinta) e +5 dias úteis (próxima quarta)
    [DeliveryMode.EXPRESS, "2026-12-16T10:00:00-03:00", "2026-12-17T23:59:59-03:00"],
    [DeliveryMode.STANDARD, "2026-12-16T10:00:00-03:00", "2026-12-23T23:59:59-03:00"],
    // Sábado -> segunda como primeiro dia e sexta (25/12, feriado) como quinto
    [DeliveryMode.EXPRESS, "2026-12-19T10:00:00-03:00", "2026-12-21T23:59:59-03:00"],
    [DeliveryMode.STANDARD, "2026-12-19T10:00:00-03:00", "2026-12-25T23:59:59-03:00"],
    // Domingo -> segunda como primeiro dia e sexta como quinto
    [DeliveryMode.EXPRESS, "2026-12-20T10:00:00-03:00", "2026-12-21T23:59:59-03:00"],
    [DeliveryMode.STANDARD, "2026-12-20T10:00:00-03:00", "2026-12-25T23:59:59-03:00"],
    // Virada de ano caindo em sábado
    [DeliveryMode.EXPRESS, "2022-12-31T10:00:00-03:00", "2023-01-02T23:59:59-03:00"],
  ] as const;

  for (const [mode, startIso, expectedIso] of cases) {
    const result = deliveryStrategies[mode].calculate({
      ...input,
      createdAt: new Date(startIso),
    });

    assert.deepEqual(result.estimatedDeliveryAt, new Date(expectedIso));
  }
});

test("aceita valor declarado igual a zero em todas as modalidades", () => {
  assert.equal(deliveryStrategies.STANDARD.calculate({ ...input, weightKg: 1, declaredValue: 0 }).freight, 13);
  assert.equal(deliveryStrategies.EXPRESS.calculate({ ...input, weightKg: 1, declaredValue: 0 }).freight, 32);
  assert.equal(deliveryStrategies.PICKUP.calculate({ ...input, weightKg: 1, declaredValue: 0 }).freight, 0);
});

test("arredonda apenas a soma final e eleva meio centavo em STANDARD e EXPRESS", () => {
  for (const [declaredValue, expected] of [
    [0.19, 13],
    [0.2, 13.01],
    [0.3, 13.01],
  ] as const) {
    const quote = deliveryStrategies.STANDARD.calculate({
      ...input,
      weightKg: 1.001,
      declaredValue,
    });

    assert.equal(quote.freight, expected);
  }

  for (const [declaredValue, expected] of [
    [0.24, 32],
    [0.25, 32.01],
    [0.26, 32.01],
  ] as const) {
    const quote = deliveryStrategies.EXPRESS.calculate({
      ...input,
      weightKg: 1,
      declaredValue,
    });

    assert.equal(quote.freight, expected);
  }
});

test("estratégias validam entradas inválidas quando chamadas diretamente", () => {
  for (const mode of Object.values(DeliveryMode)) {
    assert.throws(() => deliveryStrategies[mode].calculate({ ...input, weightKg: 0 }), RangeError);
    assert.throws(() => deliveryStrategies[mode].calculate({ ...input, weightKg: Infinity }), TypeError);
    assert.throws(() => deliveryStrategies[mode].calculate({ ...input, declaredValue: -1 }), RangeError);
    assert.throws(() => deliveryStrategies[mode].calculate({ ...input, createdAt: new Date(NaN) }), TypeError);
  }
});

test("roundFreight rejeita valores negativos, não finitos ou fora da precisão monetária", () => {
  for (const invalid of [
    new Decimal(-0.01),
    new Decimal(NaN),
    new Decimal(Infinity),
    new Decimal(Number.MAX_SAFE_INTEGER),
  ]) {
    assert.throws(() => roundFreight(invalid), RangeError);
  }
});

test("endOfWeekday rejeita quantidade de dias inválida", () => {
  for (const days of [-1, 1.5, NaN, Infinity]) {
    assert.throws(() => endOfWeekday(createdAt, days), RangeError);
  }
});

test("registro deliveryStrategies é imutável e cobre todas as modalidades", () => {
  assert.equal(Object.isFrozen(deliveryStrategies), true);

  for (const mode of Object.values(DeliveryMode)) {
    assert.equal(typeof deliveryStrategies[mode].calculate, "function");
  }
});
