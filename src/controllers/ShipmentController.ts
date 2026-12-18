import type { Request, Response } from "express";
import type { ValidatedBodyRequest } from "../middlewares/validateBody.js";
import type { ValidatedCodeRequest } from "../middlewares/validateCode.js";
import type { ShipmentServicePort } from "../services/ShipmentService.js";

type UpdateStatusRequest = ValidatedCodeRequest & ValidatedBodyRequest;

export class ShipmentController {
  readonly #service: ShipmentServicePort;

  constructor(service: ShipmentServicePort) {
    this.#service = service;
  }

  async getAll(req: Request, res: Response): Promise<void> {
    const shipments = await this.#service.getAll({
      status: req.query.status,
      deliveryMode: req.query.deliveryMode,
    });

    res.status(200).json(shipments);
  }

  async getByCode(req: ValidatedCodeRequest, res: Response): Promise<void> {
    const shipment = await this.#service.getByCode(req.validatedCode ?? "");

    res.status(200).json(shipment);
  }

  async create(req: ValidatedBodyRequest, res: Response): Promise<void> {
    const shipment = await this.#service.create(req.validatedBody ?? {});

    res.status(201).json(shipment);
  }

  async updateStatus(req: UpdateStatusRequest, res: Response): Promise<void> {
    const shipment = await this.#service.updateStatus(req.validatedCode ?? "", req.validatedBody ?? {});

    res.status(200).json(shipment);
  }
}
