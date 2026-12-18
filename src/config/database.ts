import mysql from "mysql2/promise";
import type { Pool, PoolConnection } from "mysql2/promise";
import { env } from "./env.js";

export type DbExecutor = Pool | PoolConnection;

export const myPool: Pool = mysql.createPool({
  user: env.db.user,
  password: env.db.pass,
  host: env.db.host,
  port: env.db.port,
  database: env.db.name,
  charset: "utf8mb4",
  decimalNumbers: false,
  timezone: "local",
});

export const pool = myPool;

export async function withTransaction<T>(
  callback: (connection: PoolConnection) => Promise<T>,
  source: Pick<Pool, "getConnection"> = myPool,
): Promise<T> {
  const connection = await source.getConnection();
  let started = false;
  let discard = false;
  try {
    await connection.beginTransaction();
    started = true;
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    if (!started) {
      discard = true;
    } else {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        discard = true;
        throw new AggregateError([error, rollbackError], "Falha na operação e na reversão da transação.", {
          cause: rollbackError,
        });
      }
    }
    throw error;
  } finally {
    if (discard) connection.destroy();
    else connection.release();
  }
}
