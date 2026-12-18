import { Router } from "express";
import type { CustomerController } from "../controllers/CustomerController.js";

export function createCustomerRouter(controller: CustomerController): Router {
  const customerRouter = Router();

  customerRouter.get("/", controller.getAll.bind(controller));

  return customerRouter;
}
