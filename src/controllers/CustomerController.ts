import type { Request, Response } from "express";
import type { CustomerService } from "../services/CustomerService.js";

export class CustomerController {
  readonly #service: CustomerService;

  constructor(service: CustomerService) {
    this.#service = service;
  }

  async getAll(_req: Request, res: Response): Promise<void> {
    const customers = await this.#service.getAll();

    res.status(200).json(customers);
  }
}
