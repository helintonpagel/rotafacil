import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { myPool } from "../config/database.js";
import type { DbExecutor } from "../config/database.js";
import { NotificationMapper } from "../mappers/NotificationMapper.js";
import type { NotificationRow } from "../mappers/NotificationMapper.js";
import { Notification } from "../models/Notification.js";
import type { NotificationWriter } from "../observers/CustomerNotificationObserver.js";

export class NotificationRepository implements NotificationWriter<PoolConnection> {
  readonly #pool: DbExecutor;

  constructor(pool: DbExecutor = myPool) {
    this.#pool = pool;
  }

  async findByShipmentId(shipmentId: number, executor: DbExecutor = this.#pool): Promise<Notification[]> {
    const query = `
      SELECT
        notification_id AS id,
        event_id,
        customer_id,
        notification_message AS message,
        notification_generated_at AS generated_at
      FROM vw_shipment_history
      WHERE shipment_id = ? AND notification_id IS NOT NULL
      ORDER BY occurred_at ASC, event_id ASC
    `;

    const [rows] = await executor.execute<(NotificationRow & RowDataPacket)[]>(query, [shipmentId]);

    return rows.map((row) => NotificationMapper.toDomain(row));
  }

  async create(notification: Notification, executor: PoolConnection): Promise<number> {
    const query = `
      INSERT INTO notifications (event_id, message, generated_at)
      SELECT e.id, ?, ?
      FROM shipment_events AS e
      JOIN shipments AS s ON s.id = e.shipment_id
      WHERE e.id = ? AND s.customer_id = ?
    `;

    const data = NotificationMapper.toPersistence(notification);
    const [result] = await executor.execute<ResultSetHeader>(query, [
      data.message,
      data.generated_at,
      data.event_id,
      notification.customerId,
    ]);
    if (result.affectedRows !== 1)
      throw new RangeError("Evento inexistente ou destinatário incompatível com a encomenda.");

    return result.insertId;
  }

  async save(notification: Notification, transaction: PoolConnection): Promise<Notification> {
    const id = await this.create(notification, transaction);

    return Notification.reconstitute({
      id,
      eventId: notification.eventId,
      customerId: notification.customerId,
      message: notification.message,
      generatedAt: notification.generatedAt,
    });
  }
}
