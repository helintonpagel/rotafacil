import { NotFoundError } from "../errors/index.js";
import type { Customer } from "../models/Customer.js";

export interface CustomerReader {
  findAll(): Promise<Customer[]>;
  findById(id: number): Promise<Customer | null>;
}

export interface CustomerDto {
  readonly id: number;
  readonly name: string;
  readonly email: string;
}

export function toCustomerDto(customer: Customer): CustomerDto {
  return {
    id: customer.id,
    name: customer.name,
    email: customer.email,
  };
}

export class CustomerService {
  readonly #repository: CustomerReader;

  constructor(repository: CustomerReader) {
    this.#repository = repository;
  }

  async getAll(): Promise<CustomerDto[]> {
    const customers = await this.#repository.findAll();

    return customers.map(toCustomerDto);
  }

  async getById(id: number): Promise<Customer> {
    const customer = await this.#repository.findById(id);

    if (customer === null) {
      throw new NotFoundError(`Cliente com identificador ${id} não encontrado.`);
    }

    return customer;
  }
}
