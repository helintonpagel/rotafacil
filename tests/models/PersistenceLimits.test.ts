import assert from "node:assert/strict";
import { test } from "node:test";
import { Address } from "../../src/models/Address.js";
import { Shipment } from "../../src/models/Shipment.js";
import { Customer } from "../../src/models/Customer.js";
import { Notification } from "../../src/models/Notification.js";
import { DeliveryMode } from "../../src/models/DeliveryMode.js";
import { ShipmentStatus } from "../../src/models/ShipmentStatus.js";
import { deliveryStrategies } from "../../src/strategies/deliveryStrategies.js";

const origin = { street: "Rua A", number: "S/N", neighborhood: "Centro", city: "Canoas" };
const input = {
  code: "X".repeat(20),
  customerId: 2_147_483_647,
  origin,
  destination: origin,
  weightKg: 9_999_999.999,
  declaredValue: 9_999_999_999.99,
  deliveryMode: DeliveryMode.EXPRESS,
  createdAt: new Date(),
};
test("peso e valor declarado aceitam os limites exatos", () => {
  const shipment = Shipment.create(input);
  assert.equal(shipment.weightKg, input.weightKg);
  assert.equal(shipment.declaredValue, input.declaredValue);
  assert.equal(Shipment.create({ ...input, weightKg: 0.001, declaredValue: 0 }).weightKg, 0.001);
});
test("não arredonda entradas nem aceita excesso de precisão nas estratégias", () => {
  for (const invalid of [
    { weightKg: 0.0001 },
    { weightKg: 1.2345 },
    { weightKg: 10_000_000 },
    { declaredValue: 1.005 },
    { declaredValue: 10_000_000_000 },
  ]) {
    assert.throws(() => Shipment.create({ ...input, ...invalid }), RangeError);
    for (const strategy of Object.values(deliveryStrategies)) {
      assert.throws(() => strategy.calculate({ ...input, ...invalid }), RangeError);
    }
  }
});
test("a leitura de frete histórico também valida DECIMAL(12,2)", () => {
  const saved = {
    ...input,
    id: 1,
    status: ShipmentStatus.PENDING,
    estimatedDeliveryAt: input.createdAt,
    freight: 9_999_999_999.99,
  };
  assert.equal(Shipment.reconstitute(saved).freight, saved.freight);
  for (const freight of [0.005, 10_000_000_000]) {
    assert.throws(() => Shipment.reconstitute({ ...saved, freight }), RangeError);
  }
});
test("endereços contam caracteres Unicode após normalização", () => {
  for (const [field, max] of Object.entries({
    street: 150,
    number: 20,
    complement: 100,
    neighborhood: 100,
    city: 100,
  })) {
    const text = "🚚".repeat(max);
    assert.doesNotThrow(() => Address.create({ ...origin, [field]: " " + text + " " }));
    assert.throws(() => Address.create({ ...origin, [field]: text + "á" }), RangeError);
  }
});
test("identificadores, código, nome, e-mail e mensagem respeitam as colunas", () => {
  assert.throws(() => Shipment.create({ ...input, code: "X".repeat(21) }), RangeError);
  assert.throws(() => Shipment.create({ ...input, customerId: 2_147_483_648 }), RangeError);
  const customer = { id: 1, name: "Á".repeat(100), email: "a".repeat(250) + "@b.co" };
  assert.doesNotThrow(() => Customer.reconstitute(customer));
  assert.throws(() => Customer.reconstitute({ ...customer, name: customer.name + "X" }), RangeError);
  assert.throws(() => Customer.reconstitute({ ...customer, email: "a" + customer.email }), RangeError);
  const notice = { eventId: 1, customerId: 1, message: "a".repeat(255) };
  assert.doesNotThrow(() => Notification.create(notice));
  assert.throws(() => Notification.create({ ...notice, message: notice.message + "x" }), RangeError);
});
