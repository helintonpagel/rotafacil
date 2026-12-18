import { AppError } from "./AppError.js";
import type { ErrorDetail } from "./AppError.js";

export class ConflictError extends AppError {
  constructor(message = "Conflito de recurso.", errors: readonly ErrorDetail[] = []) {
    super(message, 409, errors);
  }
}
