import { validId, requiredText } from "./validation.js";

export interface CustomerInput {
  id: number;
  name: string;
  email: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class Customer {
  readonly id: number;
  readonly name: string;
  readonly email: string;

  private constructor(input: CustomerInput) {
    this.id = validId(input.id, "identificador do cliente");
    this.name = requiredText(input.name, "nome", 100);

    const normalizedEmail = requiredText(
      typeof input.email === "string" ? input.email.toLowerCase() : input.email,
      "e-mail",
      255,
    );

    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      throw new TypeError("E-mail inválido.");
    }

    this.email = normalizedEmail;
    Object.freeze(this);
  }

  static reconstitute(input: CustomerInput): Customer {
    return new Customer(input);
  }
}
