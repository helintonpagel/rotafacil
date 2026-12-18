import assert from "node:assert/strict";
import { test } from "node:test";
import { DeliveryMode } from "../../src/models/DeliveryMode.js";
import { ShipmentEvent } from "../../src/models/ShipmentEvent.js";
import { ShipmentStatus } from "../../src/models/ShipmentStatus.js";

const occurredAt = new Date("2026-12-18T11:00:00-03:00");

test("forCreation cria evento inicial sem status anterior e com status resultante PENDING", () => {
  const event = ShipmentEvent.forCreation({ shipmentId: 5, occurredAt });

  assert.equal(event.id, null);
  assert.equal(event.shipmentId, 5);
  assert.equal(event.previousStatus, null);
  assert.equal(event.resultingStatus, ShipmentStatus.PENDING);
  assert.deepEqual(event.occurredAt, occurredAt);

  event.occurredAt.setTime(0);
  assert.deepEqual(event.occurredAt, occurredAt);
});

test("forCreation define occurredAt automaticamente quando omitido", () => {
  const before = Date.now();
  const event = ShipmentEvent.forCreation({ shipmentId: 5 });
  const after = Date.now();

  assert.ok(event.occurredAt.getTime() >= before);
  assert.ok(event.occurredAt.getTime() <= after);
});

test("forStatusChange cria evento para transições permitidas conforme a modalidade", () => {
  const validCases = [
    [DeliveryMode.STANDARD, ShipmentStatus.PENDING, ShipmentStatus.IN_TRANSIT],
    [DeliveryMode.STANDARD, ShipmentStatus.PENDING, ShipmentStatus.CANCELLED],
    [DeliveryMode.STANDARD, ShipmentStatus.IN_TRANSIT, ShipmentStatus.DELIVERED],
    [DeliveryMode.EXPRESS, ShipmentStatus.PENDING, ShipmentStatus.IN_TRANSIT],
    [DeliveryMode.EXPRESS, ShipmentStatus.PENDING, ShipmentStatus.CANCELLED],
    [DeliveryMode.EXPRESS, ShipmentStatus.IN_TRANSIT, ShipmentStatus.DELIVERED],
    [DeliveryMode.PICKUP, ShipmentStatus.PENDING, ShipmentStatus.DELIVERED],
    [DeliveryMode.PICKUP, ShipmentStatus.PENDING, ShipmentStatus.CANCELLED],
  ] as const;

  for (const [deliveryMode, previousStatus, resultingStatus] of validCases) {
    const event = ShipmentEvent.forStatusChange({
      shipmentId: 5,
      deliveryMode,
      previousStatus,
      resultingStatus,
      occurredAt,
    });

    assert.equal(event.id, null);
    assert.equal(event.previousStatus, previousStatus);
    assert.equal(event.resultingStatus, resultingStatus);
  }
});

test("forStatusChange rejeita modalidade ou status fora do enum com TypeError", () => {
  assert.throws(
    () =>
      ShipmentEvent.forStatusChange({
        shipmentId: 1,
        deliveryMode: "INVALID" as DeliveryMode,
        previousStatus: ShipmentStatus.PENDING,
        resultingStatus: ShipmentStatus.CANCELLED,
      }),
    TypeError,
  );

  assert.throws(
    () =>
      ShipmentEvent.forStatusChange({
        shipmentId: 1,
        deliveryMode: DeliveryMode.STANDARD,
        previousStatus: "INVALID" as ShipmentStatus,
        resultingStatus: ShipmentStatus.IN_TRANSIT,
      }),
    TypeError,
  );

  assert.throws(
    () =>
      ShipmentEvent.forStatusChange({
        shipmentId: 1,
        deliveryMode: DeliveryMode.STANDARD,
        previousStatus: ShipmentStatus.PENDING,
        resultingStatus: "INVALID" as ShipmentStatus,
      }),
    TypeError,
  );
});

test("forStatusChange rejeita transições incompatíveis com a modalidade", () => {
  const invalidCases = [
    [DeliveryMode.STANDARD, ShipmentStatus.PENDING, ShipmentStatus.DELIVERED],
    [DeliveryMode.EXPRESS, ShipmentStatus.PENDING, ShipmentStatus.DELIVERED],
    [DeliveryMode.PICKUP, ShipmentStatus.PENDING, ShipmentStatus.IN_TRANSIT],
    [DeliveryMode.PICKUP, ShipmentStatus.IN_TRANSIT, ShipmentStatus.DELIVERED],
    [DeliveryMode.STANDARD, ShipmentStatus.IN_TRANSIT, ShipmentStatus.CANCELLED],
    [DeliveryMode.STANDARD, ShipmentStatus.DELIVERED, ShipmentStatus.CANCELLED],
    [DeliveryMode.STANDARD, ShipmentStatus.CANCELLED, ShipmentStatus.PENDING],
  ] as const;

  for (const [deliveryMode, previousStatus, resultingStatus] of invalidCases) {
    assert.throws(
      () =>
        ShipmentEvent.forStatusChange({
          shipmentId: 1,
          deliveryMode,
          previousStatus,
          resultingStatus,
        }),
      RangeError,
    );
  }
});

test("reconstitute aceita eventos históricos válidos de criação e alteração", () => {
  const created = ShipmentEvent.reconstitute({
    id: 1,
    shipmentId: 5,
    previousStatus: null,
    resultingStatus: ShipmentStatus.PENDING,
    occurredAt,
  });

  assert.equal(created.id, 1);
  assert.equal(created.previousStatus, null);
  assert.equal(created.resultingStatus, ShipmentStatus.PENDING);

  const pickupDelivered = ShipmentEvent.reconstitute({
    id: 2,
    shipmentId: 5,
    previousStatus: ShipmentStatus.PENDING,
    resultingStatus: ShipmentStatus.DELIVERED,
    occurredAt,
  });

  assert.equal(pickupDelivered.id, 2);
  assert.equal(pickupDelivered.previousStatus, ShipmentStatus.PENDING);
  assert.equal(pickupDelivered.resultingStatus, ShipmentStatus.DELIVERED);
});

test("reconstitute rejeita evento inicial com status resultante diferente de PENDING", () => {
  for (const resultingStatus of [ShipmentStatus.IN_TRANSIT, ShipmentStatus.DELIVERED, ShipmentStatus.CANCELLED]) {
    assert.throws(
      () =>
        ShipmentEvent.reconstitute({
          id: 1,
          shipmentId: 1,
          previousStatus: null,
          resultingStatus,
          occurredAt,
        }),
      RangeError,
    );
  }
});

test("reconstitute rejeita transições históricas impossíveis em qualquer modalidade", () => {
  const impossibleTransitions = [
    [ShipmentStatus.PENDING, ShipmentStatus.PENDING],
    [ShipmentStatus.IN_TRANSIT, ShipmentStatus.PENDING],
    [ShipmentStatus.IN_TRANSIT, ShipmentStatus.IN_TRANSIT],
    [ShipmentStatus.IN_TRANSIT, ShipmentStatus.CANCELLED],
    [ShipmentStatus.DELIVERED, ShipmentStatus.PENDING],
    [ShipmentStatus.DELIVERED, ShipmentStatus.IN_TRANSIT],
    [ShipmentStatus.DELIVERED, ShipmentStatus.CANCELLED],
    [ShipmentStatus.CANCELLED, ShipmentStatus.PENDING],
    [ShipmentStatus.CANCELLED, ShipmentStatus.IN_TRANSIT],
    [ShipmentStatus.CANCELLED, ShipmentStatus.DELIVERED],
  ] as const;

  for (const [previousStatus, resultingStatus] of impossibleTransitions) {
    assert.throws(
      () =>
        ShipmentEvent.reconstitute({
          id: 1,
          shipmentId: 1,
          previousStatus,
          resultingStatus,
          occurredAt,
        }),
      RangeError,
    );
  }
});

test("rejeita identificadores e data inválidos", () => {
  assert.throws(() => ShipmentEvent.forCreation({ shipmentId: 0 }), RangeError);
  assert.throws(() => ShipmentEvent.forCreation({ shipmentId: 1, occurredAt: new Date(NaN) }), TypeError);
  assert.throws(
    () =>
      ShipmentEvent.reconstitute({
        id: 0,
        shipmentId: 1,
        previousStatus: null,
        resultingStatus: ShipmentStatus.PENDING,
        occurredAt,
      }),
    RangeError,
  );
});

test("impede alteração em tempo de execução", () => {
  const event = ShipmentEvent.forCreation({ shipmentId: 1, occurredAt });

  assert.equal(Reflect.set(event, "resultingStatus", ShipmentStatus.DELIVERED), false);
  assert.equal(event.resultingStatus, ShipmentStatus.PENDING);
});
