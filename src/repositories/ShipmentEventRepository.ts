import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { myPool } from "../config/database.js";
import type { DbExecutor } from "../config/database.js";
import { ShipmentEventMapper } from "../mappers/ShipmentEventMapper.js";
import type { ShipmentEventRow, ShipmentHistoryEntry, ShipmentHistoryRow } from "../mappers/ShipmentEventMapper.js";
import { ShipmentEvent } from "../models/ShipmentEvent.js";

export class ShipmentEventRepository {
  readonly #pool: DbExecutor;

  constructor(pool: DbExecutor = myPool) {
    this.#pool = pool;
  }

  async findByShipmentId(shipmentId: number, executor: DbExecutor = this.#pool): Promise<ShipmentEvent[]> {
    const query = `
      SELECT id, shipment_id, previous_status, resulting_status, occurred_at
      FROM shipment_events
      WHERE shipment_id = ?
      ORDER BY occurred_at ASC, id ASC
    `;

    const [rows] = await executor.execute<(ShipmentEventRow & RowDataPacket)[]>(query, [shipmentId]);

    return rows.map((row) => ShipmentEventMapper.toDomain(row));
  }

  async findHistoryByShipmentId(
    shipmentId: number,
    executor: DbExecutor = this.#pool,
  ): Promise<ShipmentHistoryEntry[]> {
    const query = `
      SELECT
        event_id,
        shipment_id,
        previous_status,
        resulting_status,
        occurred_at,
        notification_id,
        customer_id,
        notification_message,
        notification_generated_at
      FROM vw_shipment_history
      WHERE shipment_id = ?
      ORDER BY occurred_at ASC, event_id ASC
    `;

    const [rows] = await executor.execute<(ShipmentHistoryRow & RowDataPacket)[]>(query, [shipmentId]);

    return rows.map((row) => ShipmentEventMapper.toHistoryEntry(row));
  }

  async create(event: ShipmentEvent, executor: PoolConnection): Promise<number> {
    const query = `
      INSERT INTO shipment_events (shipment_id, previous_status, resulting_status, occurred_at)
      VALUES (?, ?, ?, ?)
    `;

    const data = ShipmentEventMapper.toPersistence(event);
    const [result] = await executor.execute<ResultSetHeader>(query, [
      data.shipment_id,
      data.previous_status,
      data.resulting_status,
      data.occurred_at,
    ]);

    return result.insertId;
  }

  // O Observer precisa do identificador gerado para vincular a notificação.
  async save(event: ShipmentEvent, connection: PoolConnection): Promise<ShipmentEvent> {
    const id = await this.create(event, connection);
    return ShipmentEvent.reconstitute({
      id,
      shipmentId: event.shipmentId,
      previousStatus: event.previousStatus,
      resultingStatus: event.resultingStatus,
      occurredAt: event.occurredAt,
    });
  }
}
