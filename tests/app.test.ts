import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it, mock, test } from "node:test";
import { createApp } from "../src/app.js";
import { CustomerController } from "../src/controllers/CustomerController.js";
import { ShipmentController } from "../src/controllers/ShipmentController.js";
import type { ShipmentHistoryEntry } from "../src/mappers/ShipmentEventMapper.js";
import type { ShipmentWithCustomer } from "../src/mappers/ShipmentMapper.js";
import { Customer } from "../src/models/Customer.js";
import { DeliveryMode } from "../src/models/DeliveryMode.js";
import { Notification } from "../src/models/Notification.js";
import { Shipment } from "../src/models/Shipment.js";
import { ShipmentEvent } from "../src/models/ShipmentEvent.js";
import { ShipmentStatus } from "../src/models/ShipmentStatus.js";
import { AuditLogObserver } from "../src/observers/AuditLogObserver.js";
import type { AuditEntry } from "../src/observers/AuditLogObserver.js";
import { CustomerNotificationObserver } from "../src/observers/CustomerNotificationObserver.js";
import { ShipmentEventPublisher } from "../src/observers/ShipmentEventPublisher.js";
import { createApiRouter } from "../src/routers/index.js";
import { CustomerService } from "../src/services/CustomerService.js";
import { ShipmentService } from "../src/services/ShipmentService.js";
import type { ShipmentDetailDto } from "../src/services/ShipmentService.js";

process.env.TZ = "America/Sao_Paulo";

interface FakeTx {
  readonly id: number;
}

function createInMemoryApp(options?: {
  failNotificationOnce?: boolean;
  duplicateCodeOnce?: boolean;
  failUpdate?: boolean;
  duplicateEventOnce?: boolean;
  skipNotification?: boolean;
}) {
  const customers = new Map<number, Customer>([
    [1, Customer.reconstitute({ id: 1, name: "Ana Souza", email: "ana.souza@empresa.com.br" })],
    [2, Customer.reconstitute({ id: 2, name: "Marcos Pereira", email: "marcos.pereira@empresa.com.br" })],
  ]);

  let shipments = new Map<number, Shipment>();
  let events: ShipmentEvent[] = [];
  let notifications: Notification[] = [];
  const auditEntries: AuditEntry[] = [];

  let nextShipmentId = 1;
  let duplicateEvent = options?.duplicateEventOnce;
  let nextEventId = 1;
  let nextNotificationId = 1;
  let txCounter = 1;
  let shouldFailNotification = options?.failNotificationOnce ?? false;
  let shouldDuplicateCode = options?.duplicateCodeOnce ?? false;

  const runInTransaction = async <T>(callback: (tx: FakeTx) => Promise<T>): Promise<T> => {
    const shipmentsSnapshot = new Map(shipments);
    const eventsSnapshot = [...events];
    const notificationsSnapshot = [...notifications];
    const savedIds = { nextShipmentId, nextEventId, nextNotificationId };

    try {
      return await callback({ id: txCounter++ });
    } catch (error) {
      shipments = shipmentsSnapshot;
      events = eventsSnapshot;
      notifications = notificationsSnapshot;
      nextShipmentId = savedIds.nextShipmentId;
      nextEventId = savedIds.nextEventId;
      nextNotificationId = savedIds.nextNotificationId;
      throw error;
    }
  };

  const toWithCustomer = (shipment: Shipment): ShipmentWithCustomer => {
    const customer = customers.get(shipment.customerId);

    if (customer === undefined) {
      throw new Error("Cliente ausente no repositório em memória.");
    }

    return { shipment, customer };
  };

  const shipmentRepository = {
    async findAll(): Promise<ShipmentWithCustomer[]> {
      return [...shipments.values()]
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || (b.id ?? 0) - (a.id ?? 0))
        .map(toWithCustomer);
    },
    async findById(id: number): Promise<ShipmentWithCustomer | null> {
      const shipment = shipments.get(id);

      return shipment !== undefined ? toWithCustomer(shipment) : null;
    },
    async findByCode(code: string): Promise<ShipmentWithCustomer | null> {
      const shipment = [...shipments.values()].find((item) => item.code === code);

      return shipment !== undefined ? toWithCustomer(shipment) : null;
    },
    async findByCodeForUpdate(code: string): Promise<Shipment | null> {
      const found = [...shipments.values()].find((item) => item.code === code);

      if (found === undefined || found.id === null) {
        return null;
      }

      return Shipment.reconstitute({
        id: found.id,
        code: found.code,
        customerId: found.customerId,
        origin: found.origin,
        destination: found.destination,
        weightKg: found.weightKg,
        declaredValue: found.declaredValue,
        deliveryMode: found.deliveryMode,
        status: found.status,
        freight: found.freight,
        estimatedDeliveryAt: found.estimatedDeliveryAt,
        createdAt: found.createdAt,
      });
    },
    async create(shipment: Shipment): Promise<number> {
      if (shouldDuplicateCode) {
        shouldDuplicateCode = false;
        throw Object.assign(new Error("Duplicate code"), { code: "ER_DUP_ENTRY" });
      }

      const id = nextShipmentId++;
      shipments.set(
        id,
        Shipment.reconstitute({
          id,
          code: shipment.code,
          customerId: shipment.customerId,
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

      return id;
    },
    async updateStatus(shipment: Shipment): Promise<boolean> {
      if (options?.failUpdate || shipment.id === null || !shipments.has(shipment.id)) {
        return false;
      }

      shipments.set(shipment.id, shipment);

      return true;
    },
  };

  const shipmentEventRepository = {
    async findHistoryByShipmentId(shipmentId: number): Promise<ShipmentHistoryEntry[]> {
      return events
        .filter((event) => event.shipmentId === shipmentId)
        .map((event) => ({
          event,
          notification: notifications.find((item) => item.eventId === event.id) ?? null,
        }));
    },
    async create(event: ShipmentEvent): Promise<number> {
      if (duplicateEvent) {
        duplicateEvent = false;
        throw Object.assign(new Error("Evento duplicado"), { code: "ER_DUP_ENTRY" });
      }
      const id = nextEventId++;
      const saved = ShipmentEvent.reconstitute({
        id,
        shipmentId: event.shipmentId,
        previousStatus: event.previousStatus,
        resultingStatus: event.resultingStatus,
        occurredAt: event.occurredAt,
      });
      events.push(saved);

      return id;
    },
  };

  const eventPublisher = new ShipmentEventPublisher<FakeTx>();
  eventPublisher.subscribe(
    new CustomerNotificationObserver({
      async save(notification) {
        if (shouldFailNotification) {
          shouldFailNotification = false;
          throw new Error("Falha simulada na notificação");
        }

        const saved = Notification.reconstitute({
          id: nextNotificationId++,
          eventId: notification.eventId,
          customerId: notification.customerId,
          message: notification.message,
          generatedAt: notification.generatedAt,
        });
        if (!options?.skipNotification) notifications.push(saved);

        return saved;
      },
    }),
  );
  eventPublisher.subscribe(
    new AuditLogObserver((entry) => {
      auditEntries.push(entry);
    }),
  );

  const customerService = new CustomerService({
    async findAll() {
      return [...customers.values()];
    },
    async findById(id: number) {
      return customers.get(id) ?? null;
    },
  });

  let codeSeq = 1;
  const shipmentService = new ShipmentService({
    shipmentRepository,
    shipmentEventRepository,
    customerService,
    eventPublisher,
    runInTransaction,
    generateCode: () => `RF-TEST0${codeSeq++}`,
  });

  const apiRouter = createApiRouter({
    customerController: new CustomerController(customerService),
    shipmentController: new ShipmentController(shipmentService),
  });

  const app = createApp({
    apiRouter,
    checkHealth: async () => new Date("2026-12-18T12:00:00.000Z"),
  });

  return { app, shipmentService, auditEntries, getShipmentCount: () => shipments.size };
}

const jsonHeaders = { "Content-Type": "application/json" };
const validPayload = {
  customerId: 1,
  origin: {
    street: "Rua Marechal Deodoro",
    number: "210",
    neighborhood: "Centro",
    city: "Bento Gonçalves",
    postalCode: "95700-018",
  },
  destination: {
    street: "Avenida Planalto",
    number: "845",
    neighborhood: "São Bento",
    city: "Bento Gonçalves",
  },
  weightKg: 2,
  declaredValue: 100,
  deliveryMode: DeliveryMode.EXPRESS,
};

describe("Fluxo completo da API HTTP (createApp)", () => {
  let server: Server;
  let baseUrl: string;
  let createdCode: string;
  let auditEntries: AuditEntry[];

  before(async () => {
    const context = createInMemoryApp({ duplicateCodeOnce: true });
    auditEntries = context.auditEntries;

    await new Promise<void>((resolve) => {
      server = context.app.listen(0, () => {
        const address = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("GET /api/health retorna 200 com status e data", async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    const body = (await res.json()) as { message: string; date: string };

    assert.equal(res.status, 200);
    assert.equal(body.message, "API em execução");
    assert.equal(body.date, "2026-12-18T12:00:00.000Z");
  });

  it("GET /api/customers lista os clientes existentes", async () => {
    const res = await fetch(`${baseUrl}/api/customers`);
    const body = (await res.json()) as Array<{ id: number; name: string; email: string }>;

    assert.equal(res.status, 200);
    assert.equal(body.length, 2);
    assert.equal(body[0]?.name, "Ana Souza");
  });

  it("POST /api/shipments cadastra encomenda expressa, calcula frete e registra histórico", async () => {
    const res = await fetch(`${baseUrl}/api/shipments`, {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify(validPayload),
    });
    const body = (await res.json()) as ShipmentDetailDto;

    assert.equal(res.status, 201);
    assert.equal(body.code, "RF-TEST02");
    assert.equal(body.freight, 41);
    assert.equal(body.status, ShipmentStatus.PENDING);
    assert.deepEqual(body.allowedNextStatuses, [ShipmentStatus.IN_TRANSIT, ShipmentStatus.CANCELLED]);
    assert.equal(body.history.length, 1);
    assert.equal(body.history[0]?.previousStatus, null);
    assert.equal(body.history[0]?.resultingStatus, ShipmentStatus.PENDING);
    assert.match(body.history[0]?.notification?.message ?? "", /cadastrada/);

    createdCode = body.code;
  });

  it("GET /api/shipments lista e filtra encomendas", async () => {
    const allRes = await fetch(`${baseUrl}/api/shipments`);
    const allBody = (await allRes.json()) as Array<{ code: string }>;
    assert.equal(allRes.status, 200);
    assert.equal(allBody.length, 1);
    assert.equal(allBody[0]?.code, createdCode);

    const invalidFilterRes = await fetch(`${baseUrl}/api/shipments?status=INVALIDO`);
    assert.equal(invalidFilterRes.status, 400);
  });

  it("PATCH /api/shipments/:code/status avança para IN_TRANSIT, bloqueia cancelamento e conclui entrega", async () => {
    const inTransitRes = await fetch(`${baseUrl}/api/shipments/${createdCode}/status`, {
      method: "PATCH",
      headers: jsonHeaders,
      body: JSON.stringify({ status: "in_transit" }),
    });
    const inTransitBody = (await inTransitRes.json()) as ShipmentDetailDto;

    assert.equal(inTransitRes.status, 200);
    assert.equal(inTransitBody.status, ShipmentStatus.IN_TRANSIT);
    assert.deepEqual(inTransitBody.allowedNextStatuses, [ShipmentStatus.DELIVERED]);
    assert.equal(inTransitBody.history.length, 2);

    const cancelRes = await fetch(`${baseUrl}/api/shipments/${createdCode}/status`, {
      method: "PATCH",
      headers: jsonHeaders,
      body: JSON.stringify({ status: ShipmentStatus.CANCELLED }),
    });
    assert.equal(cancelRes.status, 409);

    const deliveredRes = await fetch(`${baseUrl}/api/shipments/${createdCode}/status`, {
      method: "PATCH",
      headers: jsonHeaders,
      body: JSON.stringify({ status: ShipmentStatus.DELIVERED }),
    });
    const deliveredBody = (await deliveredRes.json()) as ShipmentDetailDto;

    assert.equal(deliveredRes.status, 200);
    assert.equal(deliveredBody.status, ShipmentStatus.DELIVERED);
    assert.deepEqual(deliveredBody.allowedNextStatuses, []);
    assert.equal(deliveredBody.history.length, 3);
    assert.ok(deliveredBody.history.every((item) => item.notification !== null));
    assert.equal(auditEntries.length, 3);
  });

  it("GET /api/shipments/:code retorna histórico completo e 404 para código inexistente", async () => {
    const foundRes = await fetch(`${baseUrl}/api/shipments/${createdCode}`);
    assert.equal(foundRes.status, 200);

    const notFoundRes = await fetch(`${baseUrl}/api/shipments/RF-999999`);
    assert.equal(notFoundRes.status, 404);
  });

  it("rejeita cliente inexistente com 404, dados inválidos com 400 e rota inexistente com 404", async () => {
    const missingCustomerRes = await fetch(`${baseUrl}/api/shipments`, {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({ ...validPayload, customerId: 999 }),
    });
    assert.equal(missingCustomerRes.status, 404);

    const invalidWeightRes = await fetch(`${baseUrl}/api/shipments`, {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({ ...validPayload, weightKg: 0 }),
    });
    assert.equal(invalidWeightRes.status, 400);

    const badJsonRes = await fetch(`${baseUrl}/api/shipments`, {
      method: "POST",
      headers: jsonHeaders,
      body: "{ invalid",
    });
    assert.equal(badJsonRes.status, 400);

    const notFoundRouteRes = await fetch(`${baseUrl}/api/nao-existe`);
    assert.equal(notFoundRouteRes.status, 404);
  });
});

describe("Atomicidade transacional (RNF-05)", () => {
  it("desfaz gravação da encomenda se um observador falhar na transação", async () => {
    const context = createInMemoryApp({ failNotificationOnce: true });
    const server = await new Promise<Server>((resolve) => {
      const instance = context.app.listen(0, () => resolve(instance));
    });
    const address = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const consoleMock = mock.method(console, "error", () => {});

    try {
      const res = await fetch(`${baseUrl}/api/shipments`, {
        method: "POST",
        headers: jsonHeaders,
        body: JSON.stringify(validPayload),
      });

      assert.equal(res.status, 500);
      assert.equal(context.getShipmentCount(), 0);
    } finally {
      consoleMock.mock.restore();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});

test("não tenta outro código se a duplicidade ocorreu na gravação do evento", async () => {
  const context = createInMemoryApp({ duplicateEventOnce: true });
  await assert.rejects(context.shipmentService.create(validPayload), /Evento duplicado/);
  assert.equal(context.getShipmentCount(), 0);
});
test("reverte cadastro sem notificação mesmo se o observador não lançar erro", async () => {
  const context = createInMemoryApp({ skipNotification: true });
  await assert.rejects(context.shipmentService.create(validPayload), /sem notificação/);
  assert.equal(context.getShipmentCount(), 0);
});
test("se nenhuma linha mudar, o serviço não registra um despacho", async () => {
  const { shipmentService } = createInMemoryApp({ failUpdate: true });
  const item = await shipmentService.create(validPayload);
  await assert.rejects(shipmentService.updateStatus(item.code, { status: "IN_TRANSIT" }), /não foi atualizado/);
  const unchanged = await shipmentService.getByCode(item.code);
  assert.equal(unchanged.status, "PENDING");
  assert.equal(unchanged.history.length, 1);
});
