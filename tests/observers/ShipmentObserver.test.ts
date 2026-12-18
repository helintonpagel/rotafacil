import assert from "node:assert/strict";
import { test } from "node:test";
import { DeliveryMode } from "../../src/models/DeliveryMode.js";
import type { Notification } from "../../src/models/Notification.js";
import { Shipment } from "../../src/models/Shipment.js";
import { ShipmentEvent } from "../../src/models/ShipmentEvent.js";
import { ShipmentStatus } from "../../src/models/ShipmentStatus.js";
import { AuditLogObserver } from "../../src/observers/AuditLogObserver.js";
import type { AuditEntry } from "../../src/observers/AuditLogObserver.js";
import { CustomerNotificationObserver } from "../../src/observers/CustomerNotificationObserver.js";
import type { NotificationWriter } from "../../src/observers/CustomerNotificationObserver.js";
import { ShipmentEventPublisher } from "../../src/observers/ShipmentEventPublisher.js";
import type { ShipmentObserver } from "../../src/observers/ShipmentObserver.js";

const origin = { street: "Rua A", number: "1", neighborhood: "Centro", city: "Canoas" };
const occurredAt = new Date("2026-12-18T11:00:00-03:00");

function makeShipment(deliveryMode: DeliveryMode, status: ShipmentStatus = ShipmentStatus.PENDING): Shipment {
  return Shipment.reconstitute({
    id: 1,
    code: "RF-001",
    customerId: 7,
    origin,
    destination: { ...origin, number: "2" },
    weightKg: 2,
    declaredValue: 100,
    deliveryMode,
    status,
    freight: deliveryMode === DeliveryMode.PICKUP ? 0 : 41,
    createdAt: occurredAt,
    estimatedDeliveryAt: occurredAt,
  });
}

test("publisher notifica inscritos em ordem, ignora duplicatas e respeita unsubscribe", async () => {
  const publisher = new ShipmentEventPublisher<string>();
  const calls: string[] = [];

  const first: ShipmentObserver<string> = {
    update(ctx) {
      calls.push(`first:${ctx.transaction}`);
    },
  };
  const second: ShipmentObserver<string> = {
    async update(ctx) {
      calls.push(`second:${ctx.transaction}`);
    },
  };

  publisher.subscribe(first);
  publisher.subscribe(first);
  publisher.subscribe(second);

  const shipment = makeShipment(DeliveryMode.EXPRESS);
  const event = ShipmentEvent.reconstitute({
    id: 10,
    shipmentId: 1,
    previousStatus: null,
    resultingStatus: ShipmentStatus.PENDING,
    occurredAt,
  });

  await publisher.notify({ shipment, event, transaction: "tx-1" });
  assert.deepEqual(calls, ["first:tx-1", "second:tx-1"]);

  publisher.unsubscribe(first);
  await publisher.notify({ shipment, event, transaction: "tx-2" });
  assert.deepEqual(calls, ["first:tx-1", "second:tx-1", "second:tx-2"]);
});

test("publisher propaga falha de um observer e interrompe os seguintes para permitir rollback", async () => {
  const publisher = new ShipmentEventPublisher();
  let secondCalled = false;

  publisher.subscribe({
    async update() {
      throw new Error("Falha ao gravar notificação");
    },
  });
  publisher.subscribe({
    update() {
      secondCalled = true;
    },
  });

  const shipment = makeShipment(DeliveryMode.STANDARD);
  const event = ShipmentEvent.reconstitute({
    id: 10,
    shipmentId: 1,
    previousStatus: null,
    resultingStatus: ShipmentStatus.PENDING,
    occurredAt,
  });

  await assert.rejects(() => publisher.notify({ shipment, event, transaction: "tx" }), /Falha ao gravar notificação/);
  assert.equal(secondCalled, false);
});

test("CustomerNotificationObserver gera a mensagem adequada para cada transição e repassa a transação", async () => {
  const saved: Array<{ notification: Notification; transaction: string }> = [];
  const writer: NotificationWriter<string> = {
    save(notification, transaction) {
      saved.push({ notification, transaction });

      return notification;
    },
  };

  const publisher = new ShipmentEventPublisher<string>();
  publisher.subscribe(new CustomerNotificationObserver(writer));

  const cases = [
    [DeliveryMode.EXPRESS, null, ShipmentStatus.PENDING, "Encomenda RF-001 cadastrada e aguardando despacho."],
    [
      DeliveryMode.PICKUP,
      null,
      ShipmentStatus.PENDING,
      "Encomenda RF-001 cadastrada e disponível para retirada no balcão.",
    ],
    [DeliveryMode.STANDARD, ShipmentStatus.PENDING, ShipmentStatus.IN_TRANSIT, "Encomenda RF-001 saiu para entrega."],
    [DeliveryMode.STANDARD, ShipmentStatus.IN_TRANSIT, ShipmentStatus.DELIVERED, "Encomenda RF-001 foi entregue."],
    [DeliveryMode.PICKUP, ShipmentStatus.PENDING, ShipmentStatus.DELIVERED, "Encomenda RF-001 foi retirada no balcão."],
    [DeliveryMode.EXPRESS, ShipmentStatus.PENDING, ShipmentStatus.CANCELLED, "Encomenda RF-001 foi cancelada."],
  ] as const;

  for (const [index, [deliveryMode, previousStatus, resultingStatus, expectedMessage]] of cases.entries()) {
    const shipment = makeShipment(deliveryMode, resultingStatus);
    const event = ShipmentEvent.reconstitute({
      id: index + 1,
      shipmentId: 1,
      previousStatus,
      resultingStatus,
      occurredAt,
    });

    await publisher.notify({ shipment, event, transaction: `tx-${index + 1}` });

    const recorded = saved[index];
    assert.ok(recorded !== undefined);
    assert.equal(recorded.transaction, `tx-${index + 1}`);
    assert.equal(recorded.notification.eventId, index + 1);
    assert.equal(recorded.notification.customerId, shipment.customerId);
    assert.equal(recorded.notification.message, expectedMessage);
    assert.deepEqual(recorded.notification.generatedAt, occurredAt);
  }
});

test("CustomerNotificationObserver rejeita evento sem id persistido", async () => {
  const writer: NotificationWriter = {
    save(notification) {
      return notification;
    },
  };
  const observer = new CustomerNotificationObserver(writer);
  const shipment = makeShipment(DeliveryMode.STANDARD);
  const unsavedEvent = ShipmentEvent.forCreation({ shipmentId: 1, occurredAt });

  await assert.rejects(() => observer.update({ shipment, event: unsavedEvent, transaction: "tx" }), RangeError);
});

test("AuditLogObserver envia registro estruturado e imutável para o sink", async () => {
  const entries: AuditEntry[] = [];
  const publisher = new ShipmentEventPublisher();
  publisher.subscribe(
    new AuditLogObserver((entry) => {
      entries.push(entry);
    }),
  );

  const shipment = makeShipment(DeliveryMode.EXPRESS, ShipmentStatus.IN_TRANSIT);
  const event = ShipmentEvent.reconstitute({
    id: 25,
    shipmentId: 1,
    previousStatus: ShipmentStatus.PENDING,
    resultingStatus: ShipmentStatus.IN_TRANSIT,
    occurredAt,
  });

  await publisher.notify({ shipment, event, transaction: "tx" });

  assert.equal(entries.length, 1);
  assert.deepEqual(entries[0], {
    shipmentCode: "RF-001",
    deliveryMode: DeliveryMode.EXPRESS,
    previousStatus: ShipmentStatus.PENDING,
    resultingStatus: ShipmentStatus.IN_TRANSIT,
    occurredAt: occurredAt.toISOString(),
  });
  assert.equal(Object.isFrozen(entries[0]), true);
});

const savedCreation = {
  id: 20,
  shipmentId: 1,
  previousStatus: null,
  resultingStatus: ShipmentStatus.PENDING,
  occurredAt,
};

test("publisher rejeita dados inconsistentes antes de executar qualquer observador", async () => {
  const publisher = new ShipmentEventPublisher();
  let calls = 0;
  publisher.subscribe({
    update() {
      calls++;
    },
  });
  const shipment = makeShipment(DeliveryMode.STANDARD);
  const event = ShipmentEvent.reconstitute(savedCreation);
  const context = { shipment, event, transaction: {} };
  await assert.rejects(publisher.notify({ ...context, transaction: undefined }), /transação/);
  await assert.rejects(
    publisher.notify({ ...context, event: ShipmentEvent.forCreation({ shipmentId: 1 }) }),
    /persistido/,
  );
  await assert.rejects(
    publisher.notify({ ...context, event: ShipmentEvent.reconstitute({ ...savedCreation, shipmentId: 9 }) }),
    /pertence/,
  );
  await assert.rejects(
    publisher.notify({ ...context, shipment: makeShipment(DeliveryMode.STANDARD, ShipmentStatus.IN_TRANSIT) }),
    /divergente/,
  );
  await assert.rejects(
    publisher.notify({
      ...context,
      shipment: makeShipment(DeliveryMode.STANDARD, ShipmentStatus.DELIVERED),
      event: ShipmentEvent.reconstitute({
        ...savedCreation,
        previousStatus: ShipmentStatus.PENDING,
        resultingStatus: ShipmentStatus.DELIVERED,
      }),
    }),
    /modalidade/,
  );
  assert.equal(calls, 0);
});

test("notificação e auditoria usam a mesma transação, em sequência", async () => {
  const transaction = { id: 1 };
  const publisher = new ShipmentEventPublisher<typeof transaction>();
  const calls: string[] = [];
  publisher.subscribe(
    new CustomerNotificationObserver({
      async save(notification, tx) {
        assert.equal(tx, transaction);
        await Promise.resolve();
        calls.push("notificação");
        return notification;
      },
    }),
  );
  publisher.subscribe(
    new AuditLogObserver((entry, tx) => {
      assert.equal(tx, transaction);
      assert.equal(entry.shipmentCode, "RF-001");
      calls.push("auditoria");
    }),
  );
  await publisher.notify({
    shipment: makeShipment(DeliveryMode.PICKUP),
    event: ShipmentEvent.reconstitute(savedCreation),
    transaction,
  });
  assert.deepEqual(calls, ["notificação", "auditoria"]);
});

test("mudanças de inscrição não alteram a publicação em andamento", async () => {
  const publisher = new ShipmentEventPublisher();
  const calls: string[] = [];
  const last: ShipmentObserver = {
    update() {
      calls.push("último");
    },
  };
  publisher.subscribe({
    update(context) {
      assert.ok(Object.isFrozen(context.shipment));
      assert.equal("changeStatus" in context.shipment, false);
      publisher.unsubscribe(last);
      calls.push("primeiro");
    },
  });
  publisher.subscribe(last);
  const context = {
    shipment: makeShipment(DeliveryMode.EXPRESS),
    event: ShipmentEvent.reconstitute(savedCreation),
    transaction: {},
  };
  await publisher.notify(context);
  await publisher.notify(context);
  assert.deepEqual(calls, ["primeiro", "último", "primeiro"]);
});

test("o observador chamado diretamente não envia ao cliente de outra encomenda", async () => {
  let writes = 0;
  const observer = new CustomerNotificationObserver({
    save(notification) {
      writes++;
      return notification;
    },
  });
  await assert.rejects(
    observer.update({
      shipment: makeShipment(DeliveryMode.STANDARD),
      event: ShipmentEvent.reconstitute({ ...savedCreation, shipmentId: 99 }),
      transaction: {},
    }),
    /pertence/,
  );
  assert.equal(writes, 0);
});
