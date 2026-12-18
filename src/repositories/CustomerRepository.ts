import { validId } from "../models/validation.js";
import type { RowDataPacket } from "mysql2/promise";
import { myPool } from "../config/database.js";
import type { DbExecutor } from "../config/database.js";
import { CustomerMapper } from "../mappers/CustomerMapper.js";
import type { CustomerRow } from "../mappers/CustomerMapper.js";
import type { Customer } from "../models/Customer.js";

export class CustomerRepository {
  readonly #pool: DbExecutor;

  constructor(pool: DbExecutor = myPool) {
    this.#pool = pool;
  }

  async findAll(executor: DbExecutor = this.#pool): Promise<Customer[]> {
    const query = `
      SELECT id, name, email
      FROM customers
      ORDER BY id ASC
    `;

    const [rows] = await executor.execute<(CustomerRow & RowDataPacket)[]>(query);

    return rows.map((row) => CustomerMapper.toDomain(row));
  }

  async findById(id: number, executor: DbExecutor = this.#pool): Promise<Customer | null> {
    const query = `
      SELECT id, name, email
      FROM customers
      WHERE id = ?
    `;

    const [rows] = await executor.execute<(CustomerRow & RowDataPacket)[]>(query, [validId(id, "cliente")]);
    const row = rows[0];

    if (row === undefined) {
      return null;
    }

    return CustomerMapper.toDomain(row);
  }
}
