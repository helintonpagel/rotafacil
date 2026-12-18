import assert from "node:assert/strict";
import { test } from "node:test";
import { AppError, BadRequestError, ConflictError, NotFoundError } from "../../src/errors/index.js";

test("subclasses de AppError definem status HTTP, mensagem padrão e marca operacional", () => {
  const badRequest = new BadRequestError();
  const notFound = new NotFoundError();
  const conflict = new ConflictError();

  assert.ok(badRequest instanceof AppError);
  assert.equal(badRequest.statusCode, 400);
  assert.equal(badRequest.isOperational, true);
  assert.equal(badRequest.errors, undefined);

  assert.ok(notFound instanceof AppError);
  assert.equal(notFound.statusCode, 404);
  assert.equal(notFound.isOperational, true);

  assert.ok(conflict instanceof AppError);
  assert.equal(conflict.statusCode, 409);
  assert.equal(conflict.isOperational, true);
});

test("AppError preserva detalhes de validação como cópia defensiva", () => {
  const details = [{ field: "weightKg", message: "peso deve ser superior a zero." }];
  const error = new BadRequestError("Falha de validação.", details);

  details.push({ field: "other", message: "ignorado" });

  assert.equal(error.message, "Falha de validação.");
  assert.deepEqual(error.errors, [{ field: "weightKg", message: "peso deve ser superior a zero." }]);
});
