import assert from "node:assert/strict";
import { test } from "node:test";
import { Address } from "../../src/models/Address.js";
import { DeliveryMode as Mode } from "../../src/models/DeliveryMode.js";
import { Shipment } from "../../src/models/Shipment.js";
import { ShipmentEvent } from "../../src/models/ShipmentEvent.js";
import { ShipmentStatus as Status } from "../../src/models/ShipmentStatus.js";

process.env.TZ = "America/Sao_Paulo";

const origin = { street: "Rua A", number: "1", neighborhood: "Centro", city: "Canoas" };
const input = {
  code: "RF1",
  customerId: 1,
  origin,
  destination: { ...origin, number: "2" },
  weightKg: 2,
  declaredValue: 100,
  deliveryMode: Mode.EXPRESS,
  createdAt: new Date("2026-12-18T11:00:00-03:00"),
};

test("o cadastro ignora dados de frete, previsão e status enviados pelo cliente", () => {
  const untrusted = {
    ...input,
    freight: 0,
    estimatedDeliveryAt: new Date(0),
    status: Status.DELIVERED,
    id: 3,
  };
  const shipment = Shipment.create(untrusted);

  assert.equal(shipment.id, null);
  assert.equal(shipment.status, Status.PENDING);
  assert.equal(shipment.freight, 41);
  assert.deepEqual(shipment.estimatedDeliveryAt, new Date("2026-12-21T23:59:59-03:00"));
});

test("o cadastro aceita instâncias de Address, valor declarado zero e define createdAt padrão", () => {
  const originAddress = Address.create(origin);
  const destinationAddress = Address.create({ ...origin, number: "2" });
  const before = Date.now();
  const shipment = Shipment.create({
    code: "  RF-002  ",
    customerId: 1,
    origin: originAddress,
    destination: destinationAddress,
    weightKg: 1,
    declaredValue: 0,
    deliveryMode: Mode.PICKUP,
  });
  const after = Date.now();

  assert.equal(shipment.code, "RF-002");
  assert.equal(shipment.origin, originAddress);
  assert.equal(shipment.destination, destinationAddress);
  assert.equal(shipment.declaredValue, 0);
  assert.equal(shipment.freight, 0);
  assert.ok(shipment.createdAt.getTime() >= before);
  assert.ok(shipment.createdAt.getTime() <= after);
  assert.deepEqual(shipment.estimatedDeliveryAt, shipment.createdAt);
});

test("a reconstituição conserva a tarifa, o prazo e devolve cópias defensivas das datas", () => {
  const saved = {
    ...input,
    id: 4,
    status: Status.IN_TRANSIT,
    freight: 32,
    estimatedDeliveryAt: new Date("2026-12-22T19:00:00-03:00"),
  };
  const shipment = Shipment.reconstitute(saved);

  shipment.createdAt.setTime(0);
  shipment.estimatedDeliveryAt.setTime(0);

  assert.deepEqual(shipment.createdAt, saved.createdAt);
  assert.deepEqual(shipment.estimatedDeliveryAt, saved.estimatedDeliveryAt);
  assert.equal(shipment.freight, 32);
  assert.equal(shipment.status, Status.IN_TRANSIT);
});

test("reconstituição rejeita encomenda PICKUP com status IN_TRANSIT e campos inválidos", () => {
  const baseSaved = {
    ...input,
    id: 4,
    status: Status.PENDING,
    freight: 0,
    estimatedDeliveryAt: input.createdAt,
  };

  assert.throws(
    () => Shipment.reconstitute({ ...baseSaved, deliveryMode: Mode.PICKUP, status: Status.IN_TRANSIT }),
    RangeError,
  );
  assert.throws(() => Shipment.reconstitute({ ...baseSaved, id: 0 }), RangeError);
  assert.throws(() => Shipment.reconstitute({ ...baseSaved, freight: -1 }), RangeError);
  assert.throws(() => Shipment.reconstitute({ ...baseSaved, status: "INVALID" as Status }), TypeError);
});

test("valida o cadastro antes de aplicar a estratégia", () => {
  for (const data of [
    { code: "   " },
    { customerId: 0 },
    { weightKg: 0 },
    { weightKg: Infinity },
    { declaredValue: -1 },
    { deliveryMode: "INVALID" as Mode },
    { createdAt: new Date(NaN) },
  ]) {
    assert.throws(() => Shipment.create({ ...input, ...data }));
  }
});

test("getAllowedNextStatuses retorna apenas transições permitidas para cada modalidade e status", () => {
  const cases = [
    [Mode.STANDARD, Status.PENDING, [Status.IN_TRANSIT, Status.CANCELLED]],
    [Mode.STANDARD, Status.IN_TRANSIT, [Status.DELIVERED]],
    [Mode.STANDARD, Status.DELIVERED, []],
    [Mode.STANDARD, Status.CANCELLED, []],
    [Mode.EXPRESS, Status.PENDING, [Status.IN_TRANSIT, Status.CANCELLED]],
    [Mode.EXPRESS, Status.IN_TRANSIT, [Status.DELIVERED]],
    [Mode.EXPRESS, Status.DELIVERED, []],
    [Mode.EXPRESS, Status.CANCELLED, []],
    [Mode.PICKUP, Status.PENDING, [Status.DELIVERED, Status.CANCELLED]],
    [Mode.PICKUP, Status.DELIVERED, []],
    [Mode.PICKUP, Status.CANCELLED, []],
  ] as const;

  for (const [deliveryMode, status, expected] of cases) {
    const shipment = Shipment.reconstitute({
      ...input,
      id: 1,
      deliveryMode,
      status,
      freight: 0,
      estimatedDeliveryAt: input.createdAt,
    });

    assert.deepEqual(shipment.getAllowedNextStatuses(), expected);
  }
});

for (const mode of Object.values(Mode)) {
  test(`encomenda e evento seguem as mesmas transições em ${mode}`, () => {
    for (const previousStatus of Object.values(Status)) {
      if (mode === Mode.PICKUP && previousStatus === Status.IN_TRANSIT) continue;

      for (const resultingStatus of Object.values(Status)) {
        const shipment = Shipment.reconstitute({
          ...input,
          deliveryMode: mode,
          id: 1,
          status: previousStatus,
          freight: 0,
          estimatedDeliveryAt: input.createdAt,
        });
        const event = () =>
          ShipmentEvent.forStatusChange({
            shipmentId: 1,
            deliveryMode: mode,
            previousStatus,
            resultingStatus,
          });
        const valid =
          previousStatus === Status.PENDING
            ? [Status.CANCELLED, mode === Mode.PICKUP ? Status.DELIVERED : Status.IN_TRANSIT].includes(resultingStatus)
            : previousStatus === Status.IN_TRANSIT && resultingStatus === Status.DELIVERED;

        if (valid) {
          assert.deepEqual(shipment.changeStatus(resultingStatus), {
            previousStatus,
            resultingStatus,
          });
          assert.equal(event().resultingStatus, shipment.status);
        } else {
          assert.throws(() => shipment.changeStatus(resultingStatus), RangeError);
          assert.throws(event, RangeError);
          assert.equal(shipment.status, previousStatus);
        }
      }
    }
  });
}

test("changeStatus rejeita status fora do enum com TypeError e mantém status atual", () => {
  const shipment = Shipment.create(input);

  assert.throws(() => shipment.changeStatus("INVALID" as Status), TypeError);
  assert.equal(shipment.status, Status.PENDING);
});

test("executa ciclo completo de vida e impede alteração direta das propriedades públicas", () => {
  const shipment = Shipment.create(input);

  assert.equal(Reflect.set(shipment, "freight", 0), false);
  assert.equal(shipment.freight, 41);

  assert.deepEqual(shipment.changeStatus(Status.IN_TRANSIT), {
    previousStatus: Status.PENDING,
    resultingStatus: Status.IN_TRANSIT,
  });
  assert.deepEqual(shipment.changeStatus(Status.DELIVERED), {
    previousStatus: Status.IN_TRANSIT,
    resultingStatus: Status.DELIVERED,
  });
  assert.deepEqual(shipment.getAllowedNextStatuses(), []);
});
