import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { myPool, withTransaction } from "./config/myPool.js";
import { CustomerController } from "./controllers/CustomerController.js";
import { ShipmentController } from "./controllers/ShipmentController.js";
import { AuditLogObserver } from "./observers/AuditLogObserver.js";
import { CustomerNotificationObserver } from "./observers/CustomerNotificationObserver.js";
import { ShipmentEventPublisher } from "./observers/ShipmentEventPublisher.js";
import { CustomerRepository } from "./repositories/CustomerRepository.js";
import { NotificationRepository } from "./repositories/NotificationRepository.js";
import { ShipmentEventRepository } from "./repositories/ShipmentEventRepository.js";
import { ShipmentRepository } from "./repositories/ShipmentRepository.js";
import { createApiRouter } from "./routers/index.js";
import { CustomerService } from "./services/CustomerService.js";
import { ShipmentService } from "./services/ShipmentService.js";

const customerRepository = new CustomerRepository(myPool);
const shipmentRepository = new ShipmentRepository(myPool);
const shipmentEventRepository = new ShipmentEventRepository(myPool);
const notificationRepository = new NotificationRepository(myPool);

const eventPublisher = new ShipmentEventPublisher<PoolConnection>();
eventPublisher.subscribe(new CustomerNotificationObserver<PoolConnection>(notificationRepository));
eventPublisher.subscribe(
  new AuditLogObserver<PoolConnection>((entry) => {
    if (env.nodeEnv !== "test") {
      process.stdout.write(`[AUDIT] ${JSON.stringify(entry)}\n`);
    }
  }),
);

const customerService = new CustomerService(customerRepository);
const shipmentService = new ShipmentService({
  shipmentRepository,
  shipmentEventRepository,
  customerService,
  eventPublisher,
  runInTransaction: withTransaction,
});

const apiRouter = createApiRouter({
  customerController: new CustomerController(customerService),
  shipmentController: new ShipmentController(shipmentService),
});

interface HealthRow extends RowDataPacket {
  ok: number;
}

export const app = createApp({
  apiRouter,
  checkHealth: async () => {
    const [rows] = await myPool.query<HealthRow[]>("SELECT 1 AS ok");

    if (!rows[0]?.ok) throw new Error("Banco indisponível.");
    return new Date();
  },
});
