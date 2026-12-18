import type { NextFunction, Request, Response } from "express";
import { AppError, BadRequestError } from "../errors/index.js";

function isJsonSyntaxError(err: unknown): boolean {
  return err instanceof SyntaxError && "status" in err && (err as { status?: unknown }).status === 400 && "body" in err;
}

export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  const error = isJsonSyntaxError(err) ? new BadRequestError("JSON inválido.") : err;

  if (error instanceof AppError && error.isOperational) {
    res.status(error.statusCode).json({
      status: error.statusCode,
      message: error.message,
      ...(error.errors !== undefined ? { errors: error.errors } : {}),
    });
    return;
  }

  // eslint-disable-next-line no-console
  console.error(`[${req.method}] ${req.originalUrl} >>`, error);

  res.status(500).json({
    status: 500,
    message: "Erro interno do servidor.",
  });
}
