import { ShipmentStatus } from "../models/ShipmentStatus.js";
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { myPool } from "../config/database.js";
import type { DbExecutor } from "../config/database.js";
import { ShipmentMapper } from "../mappers/ShipmentMapper.js";
import type { ShipmentDetailsRow, ShipmentRow, ShipmentWithCustomer } from "../mappers/ShipmentMapper.js";
import type { Shipment } from "../models/Shipment.js";

export class ShipmentRepository {
  readonly #pool: DbExecutor;

  constructor(pool: DbExecutor = myPool) {
    this.#pool = pool;
  }

  async findAll(executor: DbExecutor = this.#pool): Promise<ShipmentWithCustomer[]> {
    const query = `
      SELECT *
      FROM vw_shipment_details
      ORDER BY created_at DESC, id DESC
    `;

    const [rows] = await executor.execute<(ShipmentDetailsRow & RowDataPacket)[]>(query);

    return rows.map((row) => ShipmentMapper.toDetails(row));
  }

  async findById(id: number, executor: DbExecutor = this.#pool): Promise<ShipmentWithCustomer | null> {
    const query = `
      SELECT *
      FROM vw_shipment_details
      WHERE id = ?
    `;

    const [rows] = await executor.execute<(ShipmentDetailsRow & RowDataPacket)[]>(query, [id]);
    const row = rows[0];

    if (row === undefined) {
      return null;
    }

    return ShipmentMapper.toDetails(row);
  }

  async findByCode(code: string, executor: DbExecutor = this.#pool): Promise<ShipmentWithCustomer | null> {
    const query = `
      SELECT *
      FROM vw_shipment_details
      WHERE code = ?
    `;

    const [rows] = await executor.execute<(ShipmentDetailsRow & RowDataPacket)[]>(query, [code]);
    const row = rows[0];

    if (row === undefined) {
      return null;
    }

    return ShipmentMapper.toDetails(row);
  }

  async findByCodeForUpdate(code: string, connection: PoolConnection): Promise<Shipment | null> {
    const query = `
      SELECT
        id,
        customer_id,
        code,
        weight_kg,
        declared_value,
        delivery_mode,
        status,
        freight,
        estimated_delivery_at,
        created_at,
        origin_street,
        origin_number,
        origin_complement,
        origin_neighborhood,
        origin_city,
        origin_postal_code,
        destination_street,
        destination_number,
        destination_complement,
        destination_neighborhood,
        destination_city,
        destination_postal_code
      FROM shipments
      WHERE code = ?
      FOR UPDATE
    `;

    const [rows] = await connection.execute<(ShipmentRow & RowDataPacket)[]>(query, [code]);
    const row = rows[0];

    if (row === undefined) {
      return null;
    }

    return ShipmentMapper.toDomain(row);
  }

  async create(shipment: Shipment, executor: PoolConnection): Promise<number> {
    if (shipment.id !== null || shipment.status !== ShipmentStatus.PENDING) {
      throw new RangeError("Somente encomendas novas e pendentes podem ser cadastradas.");
    }
    const query = `
      INSERT INTO shipments (
        customer_id,
        code,
        weight_kg,
        declared_value,
        delivery_mode,
        status,
        freight,
        estimated_delivery_at,
        created_at,
        origin_street,
        origin_number,
        origin_complement,
        origin_neighborhood,
        origin_city,
        origin_postal_code,
        destination_street,
        destination_number,
        destination_complement,
        destination_neighborhood,
        destination_city,
        destination_postal_code
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const data = ShipmentMapper.toPersistence(shipment);
    const [result] = await executor.execute<ResultSetHeader>(query, [
      data.customer_id,
      data.code,
      data.weight_kg,
      data.declared_value,
      data.delivery_mode,
      data.status,
      data.freight,
      data.estimated_delivery_at,
      data.created_at,
      data.origin_street,
      data.origin_number,
      data.origin_complement,
      data.origin_neighborhood,
      data.origin_city,
      data.origin_postal_code,
      data.destination_street,
      data.destination_number,
      data.destination_complement,
      data.destination_neighborhood,
      data.destination_city,
      data.destination_postal_code,
    ]);

    return result.insertId;
  }

  async updateStatus(shipment: Shipment, executor: PoolConnection): Promise<boolean> {
    if (shipment.id === null) {
      throw new RangeError("A encomenda precisa estar persistida para atualizar o status.");
    }

    const query = `
      UPDATE shipments
      SET status = ?
      WHERE id = ?
    `;

    const [result] = await executor.execute<ResultSetHeader>(query, [shipment.status, shipment.id]);

    return result.affectedRows > 0;
  }

  async save(shipment: Shipment, connection: PoolConnection): Promise<Shipment> {
    const id = await this.create(shipment, connection);
    const result = await this.findById(id, connection);
    if (!result) throw new Error("Encomenda recém-inserida não encontrada.");
    return result.shipment;
  }
}
