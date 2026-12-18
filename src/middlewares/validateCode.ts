import type { NextFunction, Request, Response } from "express";
import { BadRequestError } from "../errors/index.js";

export interface ValidatedCodeRequest extends Request {
  validatedCode?: string;
}

const SHIPMENT_CODE_PATTERN = /^[A-Za-z0-9-]{1,20}$/;

export function validateCode(req: ValidatedCodeRequest, _res: Response, next: NextFunction): void {
  const rawCode: unknown = req.params.code;

  if (typeof rawCode !== "string") {
    throw new BadRequestError("Código da encomenda inválido.");
  }

  const normalizedCode = rawCode.trim().toUpperCase();

  if (!SHIPMENT_CODE_PATTERN.test(normalizedCode)) {
    throw new BadRequestError("Código da encomenda inválido.");
  }

  req.validatedCode = normalizedCode;
  next();
}
