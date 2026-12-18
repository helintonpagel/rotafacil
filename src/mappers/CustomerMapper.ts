import { Customer } from "../models/Customer.js";

export interface CustomerRow {
  readonly id: number;
  readonly name: string;
  readonly email: string;
}

export class CustomerMapper {
  static toDomain(row: CustomerRow): Customer {
    return Customer.reconstitute({
      id: row.id,
      name: row.name,
      email: row.email,
    });
  }
}
