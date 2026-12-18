import { Router } from "express";
import type { CustomerController } from "../controllers/CustomerController.js";
import type { ShipmentController } from "../controllers/ShipmentController.js";
import { createCustomerRouter } from "./customerRouter.js";
import { createShipmentRouter } from "./shipmentRouter.js";

export interface ApiRouterDependencies {
  readonly customerController: CustomerController;
  readonly shipmentController: ShipmentController;
}

export function createApiRouter({ customerController, shipmentController }: ApiRouterDependencies): Router {
  const router = Router();

  router.use("/customers", createCustomerRouter(customerController));
  router.use("/shipments", createShipmentRouter(shipmentController));

  return router;
}
