import type { NextFunction, Request, Response } from "express";
import { BadRequestError } from "../errors/index.js";

export interface ValidatedBodyRequest extends Request {
  validatedBody?: Record<string, unknown>;
}

export function validateBody(allowedFields: readonly string[]) {
  return (req: ValidatedBodyRequest, _res: Response, next: NextFunction): void => {
    const body: unknown = req.body;

    if (body === null || typeof body !== "object" || Array.isArray(body)) {
      throw new BadRequestError("O corpo da requisição deve ser um objeto JSON válido.");
    }

    const source = body as Record<string, unknown>;
    const validatedBody: Record<string, unknown> = {};

    for (const field of allowedFields) {
      if (Object.hasOwn(source, field) && source[field] !== undefined) {
        const value = source[field];
        validatedBody[field] = typeof value === "string" ? value.trim() : value;
      }
    }

    req.validatedBody = validatedBody;
    next();
  };
}
