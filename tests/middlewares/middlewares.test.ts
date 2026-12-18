import assert from "node:assert/strict";
import { mock, test } from "node:test";
import type { NextFunction, Request, Response } from "express";
import { BadRequestError, ConflictError } from "../../src/errors/index.js";
import { errorHandler } from "../../src/middlewares/errorHandler.js";
import { validateBody } from "../../src/middlewares/validateBody.js";
import type { ValidatedBodyRequest } from "../../src/middlewares/validateBody.js";
import { validateCode } from "../../src/middlewares/validateCode.js";
import type { ValidatedCodeRequest } from "../../src/middlewares/validateCode.js";

test("validateBody filtra campos permitidos e remove espaços de textos", () => {
  const middleware = validateBody(["status", "customerId"]);
  const req = {
    body: { status: "  IN_TRANSIT  ", customerId: 1, extra: "ignorado" },
  } as unknown as ValidatedBodyRequest;
  const next = mock.fn();

  middleware(req, {} as Response, next as unknown as NextFunction);

  assert.deepEqual(req.validatedBody, { status: "IN_TRANSIT", customerId: 1 });
  assert.equal(next.mock.calls.length, 1);
});

test("validateBody rejeita corpo ausente ou array JSON", () => {
  const middleware = validateBody(["status"]);

  for (const invalidBody of [undefined, null, [], "texto"]) {
    const req = { body: invalidBody } as unknown as ValidatedBodyRequest;

    assert.throws(() => middleware(req, {} as Response, (() => {}) as NextFunction), BadRequestError);
  }
});

test("validateCode normaliza código válido e rejeita formatos inválidos", () => {
  const req = { params: { code: "  rf-202601  " } } as unknown as ValidatedCodeRequest;
  const next = mock.fn();

  validateCode(req, {} as Response, next as unknown as NextFunction);

  assert.equal(req.validatedCode, "RF-202601");
  assert.equal(next.mock.calls.length, 1);

  for (const invalidCode of ["", "   ", "RF 001", "RF@001", "A".repeat(21)]) {
    const invalidReq = { params: { code: invalidCode } } as unknown as ValidatedCodeRequest;

    assert.throws(() => validateCode(invalidReq, {} as Response, (() => {}) as NextFunction), BadRequestError);
  }
});

test("errorHandler delega para next quando headersSent for true", () => {
  const err = new Error("Falha tardia");
  const next = mock.fn();

  errorHandler(err, {} as Request, { headersSent: true } as Response, next as unknown as NextFunction);

  assert.equal(next.mock.calls.length, 1);
  assert.equal(next.mock.calls[0]?.arguments[0], err);
});

test("errorHandler formata AppError, JSON malformado e erros inesperados", () => {
  function createMockResponse() {
    let statusCode = 0;
    let body: unknown;

    const res = {
      headersSent: false,
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(payload: unknown) {
        body = payload;
        return this;
      },
    };

    return {
      res: res as unknown as Response,
      getResult: () => ({ statusCode, body }),
    };
  }

  const req = { method: "POST", originalUrl: "/api/shipments" } as Request;
  const next = (() => {}) as NextFunction;

  const conflictRes = createMockResponse();
  errorHandler(new ConflictError("Transição inválida."), req, conflictRes.res, next);
  assert.deepEqual(conflictRes.getResult(), {
    statusCode: 409,
    body: { status: 409, message: "Transição inválida." },
  });

  const syntaxErr = Object.assign(new SyntaxError("Unexpected token"), { status: 400, body: "{" });
  const syntaxRes = createMockResponse();
  errorHandler(syntaxErr, req, syntaxRes.res, next);
  assert.deepEqual(syntaxRes.getResult(), {
    statusCode: 400,
    body: { status: 400, message: "JSON inválido." },
  });

  const consoleMock = mock.method(console, "error", () => {});
  try {
    const internalRes = createMockResponse();
    errorHandler(new Error("Crash"), req, internalRes.res, next);
    assert.deepEqual(internalRes.getResult(), {
      statusCode: 500,
      body: { status: 500, message: "Erro interno do servidor." },
    });
    assert.equal(consoleMock.mock.calls.length, 1);
  } finally {
    consoleMock.mock.restore();
  }
});
