import assert from "node:assert/strict";
import { test } from "node:test";
import { Notification } from "../../src/models/Notification.js";

const generatedAt = new Date("2026-12-18T11:00:00-03:00");

const createInput = {
  eventId: 10,
  customerId: 2,
  message: "  Encomenda RF-001 cadastrada com status PENDING.  ",
  generatedAt,
};

test("cria notificação com id nulo, mensagem normalizada e cópia defensiva da data", () => {
  const notification = Notification.create(createInput);

  assert.equal(notification.id, null);
  assert.equal(notification.eventId, 10);
  assert.equal(notification.customerId, 2);
  assert.equal(notification.message, "Encomenda RF-001 cadastrada com status PENDING.");
  assert.deepEqual(notification.generatedAt, generatedAt);

  notification.generatedAt.setTime(0);
  assert.deepEqual(notification.generatedAt, generatedAt);
});

test("define generatedAt automaticamente quando omitido na criação", () => {
  const before = Date.now();
  const notification = Notification.create({
    eventId: 10,
    customerId: 2,
    message: "Encomenda em rota.",
  });
  const after = Date.now();

  assert.ok(notification.generatedAt.getTime() >= before);
  assert.ok(notification.generatedAt.getTime() <= after);
});

test("reconstitui notificação preservando o identificador", () => {
  const notification = Notification.reconstitute({
    id: 42,
    eventId: 10,
    customerId: 2,
    message: "Encomenda entregue.",
    generatedAt,
  });

  assert.equal(notification.id, 42);
  assert.equal(notification.eventId, 10);
  assert.equal(notification.customerId, 2);
  assert.equal(notification.message, "Encomenda entregue.");
  assert.deepEqual(notification.generatedAt, generatedAt);
});

test("rejeita campos inválidos na criação e reconstituição", () => {
  assert.throws(() => Notification.create({ ...createInput, eventId: 0 }), RangeError);
  assert.throws(() => Notification.create({ ...createInput, customerId: -3 }), RangeError);
  assert.throws(() => Notification.create({ ...createInput, message: "   " }), TypeError);
  assert.throws(() => Notification.create({ ...createInput, generatedAt: new Date(NaN) }), TypeError);
  assert.throws(
    () => Notification.reconstitute({ id: 0, eventId: 1, customerId: 1, message: "Ok", generatedAt }),
    RangeError,
  );
});

test("impede alteração em tempo de execução", () => {
  const notification = Notification.create(createInput);

  assert.equal(Reflect.set(notification, "message", "Alterada"), false);
  assert.equal(notification.message, "Encomenda RF-001 cadastrada com status PENDING.");
});
