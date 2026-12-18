import { optionalText, requiredText } from "./validation.js";

export interface AddressInput {
  street: string;
  number: string;
  complement?: string | null;
  neighborhood: string;
  city: string;
  postalCode?: string | null;
}

export class Address {
  readonly street: string;
  readonly number: string;
  readonly complement: string | null;
  readonly neighborhood: string;
  readonly city: string;
  readonly postalCode: string | null;

  private constructor(input: AddressInput) {
    this.street = requiredText(input.street, "logradouro", 150);
    this.number = requiredText(input.number, "número", 20);
    this.complement = optionalText(input.complement, "complemento", 100);
    this.neighborhood = requiredText(input.neighborhood, "bairro", 100);
    this.city = requiredText(input.city, "cidade", 100);
    const postalCode = optionalText(input.postalCode, "CEP");
    if (postalCode !== null && !/^\d{5}-?\d{3}$/.test(postalCode)) {
      throw new TypeError("CEP inválido. Use 00000000 ou 00000-000.");
    }
    this.postalCode = postalCode?.replace("-", "") ?? null;
    Object.freeze(this);
  }

  static create(input: AddressInput): Address {
    return new Address(input);
  }

  equals(other: Address): boolean {
    return (
      this.street === other.street &&
      this.number === other.number &&
      this.complement === other.complement &&
      this.neighborhood === other.neighborhood &&
      this.city === other.city &&
      this.postalCode === other.postalCode
    );
  }
}
