import { AppError } from "./AppError.js";
import type { ErrorDetail } from "./AppError.js";

export class NotFoundError extends AppError {
  constructor(message = "Recurso não encontrado.", errors: readonly ErrorDetail[] = []) {
    super(message, 404, errors);
  }
}
