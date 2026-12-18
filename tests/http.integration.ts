import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { app } from "../src/bootstrap.js";
import { myPool, withTransaction } from "../src/config/database.js";
import type { CustomerDto } from "../src/services/CustomerService.js";
import type { ShipmentDetailDto } from "../src/services/ShipmentService.js";

test("HTTP e MariaDB: cadastro, despachos concorrentes, entrega e consulta do histórico", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  t.after(async () => {
    server.close();
    await myPool.end();
  });
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = "http://127.0.0.1:" + address.port;
  const request = (path: string, method = "GET", data?: unknown) =>
    fetch(base + path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  assert.match(await (await request("/")).text(), /RotaFácil/);
  const [customer] = (await (await request("/api/customers")).json()) as CustomerDto[];
  assert.ok(customer, "Carregue a seed de clientes.");
  const origin = { street: "Rua de Teste", number: "1", city: "Canoas", neighborhood: "Centro" };
  const response = await request("/api/shipments", "POST", {
    customerId: customer.id,
    origin,
    destination: { ...origin, number: "2" },
    weightKg: 2,
    declaredValue: 100,
    deliveryMode: "EXPRESS",
  });
  assert.equal(response.status, 201);
  const created = (await response.json()) as ShipmentDetailDto;
  try {
    assert.equal(created.freight, 41);
    assert.equal(created.history.length, 1);
    const path = "/api/shipments/" + created.code;
    const patch = (status: string) => request(path + "/status", "PATCH", { status });
    const dispatches = await Promise.all([patch("IN_TRANSIT"), patch("IN_TRANSIT")]);
    assert.deepEqual(dispatches.map((r) => r.status).sort(), [200, 409]);
    assert.equal((await patch("CANCELLED")).status, 409);
    assert.equal((await patch("DELIVERED")).status, 200);
    const details = (await (await request(path)).json()) as ShipmentDetailDto;
    assert.deepEqual(
      details.history.map((item) => item.resultingStatus),
      ["PENDING", "IN_TRANSIT", "DELIVERED"],
    );
    assert.ok(details.history.every((item) => item.notification?.customerId === customer.id));
    assert.deepEqual(details.allowedNextStatuses, []);
  } finally {
    // Remove exclusivamente os dados temporários deste POST, respeitando as chaves estrangeiras.
    await withTransaction(async (tx) => {
      const ids = [created.id, created.code];
      await tx.execute(
        "DELETE n FROM notifications n JOIN shipment_events e ON e.id=n.event_id JOIN shipments s ON s.id=e.shipment_id WHERE s.id=? AND s.code=?",
        ids,
      );
      await tx.execute(
        "DELETE e FROM shipment_events e JOIN shipments s ON s.id=e.shipment_id WHERE s.id=? AND s.code=?",
        ids,
      );
      await tx.execute("DELETE FROM shipments WHERE id=? AND code=?", ids);
    });
  }
});
