import assert from "node:assert/strict";
import { test } from "node:test";
import { CustomerMapper } from "../../src/mappers/CustomerMapper.js";
import { NotificationMapper } from "../../src/mappers/NotificationMapper.js";
import { ShipmentEventMapper } from "../../src/mappers/ShipmentEventMapper.js";
import { ShipmentMapper } from "../../src/mappers/ShipmentMapper.js";
import { DeliveryMode } from "../../src/models/DeliveryMode.js";
import { Notification } from "../../src/models/Notification.js";
import { Shipment } from "../../src/models/Shipment.js";
import { ShipmentEvent } from "../../src/models/ShipmentEvent.js";
import { ShipmentStatus } from "../../src/models/ShipmentStatus.js";

const createdAt = new Date("2026-12-14T09:30:00.000-03:00");
const estimatedDeliveryAt = new Date("2026-12-21T23:59:59.000-03:00");

test("CustomerMapper converte linha do banco para Customer", () => {
  const customer = CustomerMapper.toDomain({
    id: 1,
    name: "Ana Souza",
    email: "ana.souza@empresa.com.br",
  });

  assert.equal(customer.id, 1);
  assert.equal(customer.name, "Ana Souza");
  assert.equal(customer.email, "ana.souza@empresa.com.br");
});

test("ShipmentMapper converte entre linha SQL, detalhes com cliente e persistência", () => {
  const detailsRow = {
    id: 1,
    customer_id: 1,
    customer_name: "Ana Souza",
    customer_email: "ana.souza@empresa.com.br",
    code: "RF-202601",
    weight_kg: "2.500",
    declared_value: "150.00",
    delivery_mode: DeliveryMode.STANDARD,
    status: ShipmentStatus.IN_TRANSIT,
    freight: "19.00",
    estimated_delivery_at: estimatedDeliveryAt,
    created_at: createdAt,
    origin_street: "Rua Marechal Deodoro",
    origin_number: "210",
    origin_complement: "Sala 3",
    origin_neighborhood: "Centro",
    origin_city: "Bento Gonçalves",
    origin_postal_code: "95700018",
    destination_street: "Avenida Planalto",
    destination_number: "845",
    destination_complement: null,
    destination_neighborhood: "São Bento",
    destination_city: "Bento Gonçalves",
    destination_postal_code: "95703122",
  };

  const { shipment, customer } = ShipmentMapper.toDetails(detailsRow);

  assert.equal(shipment.id, 1);
  assert.equal(shipment.code, "RF-202601");
  assert.equal(shipment.weightKg, 2.5);
  assert.equal(shipment.declaredValue, 150);
  assert.equal(shipment.freight, 19);
  assert.equal(shipment.status, ShipmentStatus.IN_TRANSIT);
  assert.equal(shipment.origin.complement, "Sala 3");
  assert.equal(shipment.destination.complement, null);
  assert.equal(customer.name, "Ana Souza");

  const persistence = ShipmentMapper.toPersistence(
    Shipment.reconstitute({
      id: 1,
      customerId: shipment.customerId,
      code: shipment.code,
      origin: shipment.origin,
      destination: shipment.destination,
      weightKg: shipment.weightKg,
      declaredValue: shipment.declaredValue,
      deliveryMode: shipment.deliveryMode,
      status: shipment.status,
      freight: shipment.freight,
      estimatedDeliveryAt: shipment.estimatedDeliveryAt,
      createdAt: shipment.createdAt,
    }),
  );

  assert.equal(persistence.code, "RF-202601");
  assert.equal(persistence.origin_postal_code, "95700018");
  assert.equal(persistence.destination_complement, null);
  assert.deepEqual(persistence.created_at, createdAt);
});

test("ShipmentEventMapper converte eventos e linhas da view de histórico com ou sem notificação", () => {
  const event = ShipmentEventMapper.toDomain({
    id: 1,
    shipment_id: 1,
    previous_status: null,
    resulting_status: ShipmentStatus.PENDING,
    occurred_at: createdAt,
  });

  assert.equal(event.id, 1);
  assert.equal(event.previousStatus, null);
  assert.equal(event.resultingStatus, ShipmentStatus.PENDING);

  const persisted = ShipmentEventMapper.toPersistence(
    ShipmentEvent.forCreation({ shipmentId: 1, occurredAt: createdAt }),
  );

  assert.equal(persisted.shipment_id, 1);
  assert.equal(persisted.previous_status, null);
  assert.equal(persisted.resulting_status, ShipmentStatus.PENDING);

  const withNotification = ShipmentEventMapper.toHistoryEntry({
    event_id: 1,
    shipment_id: 1,
    previous_status: null,
    resulting_status: ShipmentStatus.PENDING,
    occurred_at: createdAt,
    notification_id: 10,
    customer_id: 1,
    notification_message: "Encomenda RF-202601 cadastrada e aguardando despacho.",
    notification_generated_at: createdAt,
  });

  assert.equal(withNotification.event.id, 1);
  assert.ok(withNotification.notification !== null);
  assert.equal(withNotification.notification.id, 10);
  assert.equal(withNotification.notification.customerId, 1);

  const withoutNotification = ShipmentEventMapper.toHistoryEntry({
    event_id: 2,
    shipment_id: 1,
    previous_status: ShipmentStatus.PENDING,
    resulting_status: ShipmentStatus.IN_TRANSIT,
    occurred_at: createdAt,
    notification_id: null,
    customer_id: 1,
    notification_message: null,
    notification_generated_at: null,
  });

  assert.equal(withoutNotification.event.id, 2);
  assert.equal(withoutNotification.notification, null);
});

test("NotificationMapper omite customer_id na persistência e o restaura na leitura", () => {
  const notification = Notification.create({
    eventId: 1,
    customerId: 3,
    message: "Encomenda RF-202603 cadastrada e disponível para retirada no balcão.",
    generatedAt: createdAt,
  });

  const persistence = NotificationMapper.toPersistence(notification);

  assert.deepEqual(persistence, {
    event_id: 1,
    message: "Encomenda RF-202603 cadastrada e disponível para retirada no balcão.",
    generated_at: createdAt,
  });

  const restored = NotificationMapper.toDomain({
    id: 6,
    event_id: 1,
    customer_id: 3,
    message: persistence.message,
    generated_at: createdAt,
  });

  assert.equal(restored.id, 6);
  assert.equal(restored.customerId, 3);
});
