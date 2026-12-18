import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { PoolConnection } from "mysql2/promise";

Object.assign(process.env, {
  PORT: "3000",
  DB_PORT: "3306",
  DB_HOST: "localhost",
  DB_NAME: "test",
  DB_USER: "test",
  DB_PASS: "",
  TZ: "America/Sao_Paulo",
});
const { withTransaction, myPool } = await import("../../src/config/database.js");
after(async () => {
  await myPool.end();
});

function fixture(failures: string[] = []) {
  const calls: string[] = [];
  function run(action: string) {
    calls.push(action);
    if (failures.includes(action)) throw new Error(action);
  }
  const connection = {
    beginTransaction: async () => run("begin"),
    commit: async () => run("commit"),
    rollback: async () => run("rollback"),
    release: () => run("release"),
    destroy: () => run("destroy"),
  } as unknown as PoolConnection;
  return { calls, source: { getConnection: async () => connection } };
}
test("confirma a operação e devolve a conexão", async () => {
  const { calls, source } = fixture();
  assert.equal(await withTransaction(async () => 42, source), 42);
  assert.deepEqual(calls, ["begin", "commit", "release"]);
});
test("falha no commit tenta reversão", async () => {
  const { calls, source } = fixture(["commit"]);
  await assert.rejects(
    withTransaction(async () => 42, source),
    /commit/,
  );
  assert.deepEqual(calls, ["begin", "commit", "rollback", "release"]);
});
test("falha no início descarta a conexão sem executar o callback", async () => {
  const { calls, source } = fixture(["begin"]);
  await assert.rejects(
    withTransaction(async () => assert.fail(), source),
    /begin/,
  );
  assert.deepEqual(calls, ["begin", "destroy"]);
});
test("rollback com falha preserva ambos os erros e descarta a conexão", async () => {
  const { calls, source } = fixture(["rollback"]);
  const original = new Error("erro original");
  await assert.rejects(
    withTransaction(async () => {
      throw original;
    }, source),
    (error) => error instanceof AggregateError && error.errors[0] === original && error.errors.length === 2,
  );
  assert.deepEqual(calls, ["begin", "rollback", "destroy"]);
});
