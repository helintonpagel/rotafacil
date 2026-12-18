import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test, after } from "node:test";
import type { PoolConnection } from "mysql2/promise";
import { myPool, withTransaction } from "../../src/config/database.js";
import { DeliveryMode } from "../../src/models/DeliveryMode.js";
import { Shipment } from "../../src/models/Shipment.js";
import { ShipmentStatus } from "../../src/models/ShipmentStatus.js";
import { ShipmentEvent } from "../../src/models/ShipmentEvent.js";
import { Notification } from "../../src/models/Notification.js";
import { CustomerNotificationObserver } from "../../src/observers/CustomerNotificationObserver.js";
import { ShipmentEventPublisher } from "../../src/observers/ShipmentEventPublisher.js";
import { CustomerRepository } from "../../src/repositories/CustomerRepository.js";
import { ShipmentRepository } from "../../src/repositories/ShipmentRepository.js";
import { ShipmentEventRepository } from "../../src/repositories/ShipmentEventRepository.js";
import { NotificationRepository } from "../../src/repositories/NotificationRepository.js";

after(async () => {
  await myPool.end();
});
const customers = new CustomerRepository();
const shipments = new ShipmentRepository();
const events = new ShipmentEventRepository();
const notifications = new NotificationRepository();
const publisher = new ShipmentEventPublisher<PoolConnection>();
publisher.subscribe(new CustomerNotificationObserver(notifications));

test("cadastro, leitura, despacho, histórico e reversão por falha do Observer", async () => {
  const code = "TEST-" + randomUUID().slice(0, 15);
  const failure = new Error("Falha simulada após gravar a notificação");
  const origin = { street: "Rua São João", number: "S/N", city: "Canoas", neighborhood: "Centro" };
  await assert.rejects(
    withTransaction(async (tx) => {
      const customer = (await customers.findAll(tx))[0];
      assert.ok(customer, "Carregue a seed de clientes antes de executar o teste.");
      assert.deepEqual(await customers.findById(customer.id, tx), customer);
      const createdAt = new Date("2026-12-18T23:30:00.123-03:00");
      const shipment = await shipments.save(
        Shipment.create({
          code,
          customerId: customer.id,
          origin,
          destination: { ...origin, number: "12" },
          deliveryMode: DeliveryMode.EXPRESS,
          weightKg: 1.001,
          declaredValue: 10.01,
          createdAt,
        }),
        tx,
      );
      assert.ok(shipment.id);
      const shipmentId = shipment.id;
      assert.equal(shipment.freight, 32.21);
      assert.equal(shipment.weightKg, 1.001);
      assert.deepEqual(shipment.createdAt, createdAt);
      assert.equal(shipment.origin.street, origin.street);
      const event = await events.save(
        ShipmentEvent.forCreation({ shipmentId: shipment.id, occurredAt: createdAt }),
        tx,
      );
      assert.ok(event.id);
      await assert.rejects(
        notifications.save(
          Notification.create({ eventId: event.id, customerId: customer.id + 1, message: "cliente errado" }),
          tx,
        ),
        RangeError,
      );
      await publisher.notify({ shipment, event, transaction: tx });
      assert.equal((await shipments.findByCode(code, tx))?.shipment.id, shipment.id);
      assert.ok((await shipments.findAll(tx)).some((row) => row.shipment.id === shipment.id));
      const current = await shipments.findByCodeForUpdate(code, tx);
      assert.ok(current?.id);
      const change = current.changeStatus(ShipmentStatus.IN_TRANSIT);
      assert.ok(await shipments.updateStatus(current, tx));
      const next = await events.save(
        ShipmentEvent.forStatusChange({
          shipmentId: current.id,
          deliveryMode: current.deliveryMode,
          ...change,
          occurredAt: new Date(createdAt.getTime() + 1),
        }),
        tx,
      );
      publisher.subscribe({
        async update() {
          const history = await events.findHistoryByShipmentId(shipmentId, tx);
          assert.equal(history.length, 2);
          assert.equal(history[1]?.notification?.customerId, customer.id);
          assert.equal((await notifications.findByShipmentId(shipmentId, tx)).length, 2);
          assert.equal((await events.findByShipmentId(shipmentId, tx)).length, 2);
          assert.equal((await shipments.findById(shipmentId, tx))?.shipment.status, ShipmentStatus.IN_TRANSIT);
          throw failure;
        },
      });
      await publisher.notify({ shipment: current, event: next, transaction: tx });
    }),
    (error) => error === failure,
  );
  assert.equal(await shipments.findByCode(code), null);
});
