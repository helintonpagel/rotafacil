import { Router } from "express";
import type { ShipmentController } from "../controllers/ShipmentController.js";
import { validateBody } from "../middlewares/validateBody.js";
import { validateCode } from "../middlewares/validateCode.js";

const createFields = ["customerId", "origin", "destination", "weightKg", "declaredValue", "deliveryMode"] as const;
const updateStatusFields = ["status"] as const;

export function createShipmentRouter(controller: ShipmentController): Router {
  const shipmentRouter = Router();

  shipmentRouter.get("/", controller.getAll.bind(controller));
  shipmentRouter.get("/:code", validateCode, controller.getByCode.bind(controller));
  shipmentRouter.post("/", validateBody(createFields), controller.create.bind(controller));
  shipmentRouter.patch(
    "/:code/status",
    validateCode,
    validateBody(updateStatusFields),
    controller.updateStatus.bind(controller),
  );

  return shipmentRouter;
}
