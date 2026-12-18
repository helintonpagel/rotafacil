export interface ErrorDetail {
  readonly field: string;
  readonly message: string;
}

export class AppError extends Error {
  readonly statusCode: number;
  readonly isOperational = true;
  readonly errors?: readonly ErrorDetail[];

  constructor(message: string, statusCode: number, errors: readonly ErrorDetail[] = []) {
    super(message);

    Object.setPrototypeOf(this, new.target.prototype);
    this.name = this.constructor.name;
    this.statusCode = statusCode;

    if (errors.length > 0) {
      this.errors = [...errors];
    }

    Error.captureStackTrace?.(this, this.constructor);
  }
}
