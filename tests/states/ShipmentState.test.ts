import assert from "node:assert/strict";
import { test } from "node:test";
import { DeliveryMode } from "../../src/models/DeliveryMode.js";
import { Shipment } from "../../src/models/Shipment.js";
import { ShipmentStatus as Status } from "../../src/models/ShipmentStatus.js";

const address = { street: "Rua A", number: "1", neighborhood: "Centro", city: "Canoas" };
const data = {
  code: "RF-10",
  customerId: 1,
  origin: address,
  destination: { ...address, number: "2" },
  weightKg: 1,
  declaredValue: 50,
  deliveryMode: DeliveryMode.STANDARD,
};

for (const deliveryMode of [DeliveryMode.STANDARD, DeliveryMode.EXPRESS]) {
  test(`${deliveryMode} muda de comportamento na mesma instância`, () => {
    const shipment = Shipment.create({ ...data, deliveryMode });
    const { freight, estimatedDeliveryAt } = shipment;
    assert.deepEqual(shipment.getAllowedNextStatuses(), [Status.IN_TRANSIT, Status.CANCELLED]);
    assert.throws(() => shipment.changeStatus(Status.DELIVERED), RangeError);
    assert.equal(shipment.status, Status.PENDING);
    assert.deepEqual(shipment.changeStatus(Status.IN_TRANSIT), {
      previousStatus: Status.PENDING,
      resultingStatus: Status.IN_TRANSIT,
    });
    assert.deepEqual(shipment.getAllowedNextStatuses(), [Status.DELIVERED]);
    assert.throws(() => shipment.changeStatus(Status.CANCELLED), RangeError);
    assert.equal(shipment.status, Status.IN_TRANSIT);
    shipment.changeStatus(Status.DELIVERED);
    assert.equal(shipment.status, Status.DELIVERED);
    assert.deepEqual(shipment.getAllowedNextStatuses(), []);
    assert.equal(shipment.freight, freight);
    assert.deepEqual(shipment.estimatedDeliveryAt, estimatedDeliveryAt);
  });
}

test("duas retiradas podem terminar com status diferentes sem interferência", () => {
  const first = Shipment.create({ ...data, deliveryMode: DeliveryMode.PICKUP });
  const second = Shipment.create({ ...data, code: "RF-11", deliveryMode: DeliveryMode.PICKUP });
  first.changeStatus(Status.CANCELLED);
  assert.deepEqual(second.getAllowedNextStatuses(), [Status.DELIVERED, Status.CANCELLED]);
  second.changeStatus(Status.DELIVERED);
  assert.equal(first.status, Status.CANCELLED);
  assert.equal(second.status, Status.DELIVERED);
  for (const shipment of [first, second]) {
    assert.deepEqual(shipment.getAllowedNextStatuses(), []);
    for (const status of Object.values(Status)) assert.throws(() => shipment.changeStatus(status), RangeError);
  }
});

test("reconstitui em trânsito e rejeita retirada em trânsito", () => {
  const saved = {
    ...data,
    id: 1,
    createdAt: new Date(),
    estimatedDeliveryAt: new Date(),
    freight: 15,
    status: Status.IN_TRANSIT,
  };
  const shipment = Shipment.reconstitute(saved);
  assert.deepEqual(shipment.getAllowedNextStatuses(), [Status.DELIVERED]);
  shipment.changeStatus(Status.DELIVERED);
  assert.equal(shipment.status, Status.DELIVERED);
  assert.throws(() => Shipment.reconstitute({ ...saved, deliveryMode: DeliveryMode.PICKUP }), RangeError);
});
