import { AppError } from "./AppError.js";
import type { ErrorDetail } from "./AppError.js";

export class BadRequestError extends AppError {
  constructor(message = "Requisição inválida.", errors: readonly ErrorDetail[] = []) {
    super(message, 400, errors);
  }
}
