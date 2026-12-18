import { fileURLToPath } from "node:url";
import express from "express";
import type { Express, Router } from "express";
import helmet from "helmet";
import { NotFoundError } from "./errors/index.js";
import { errorHandler } from "./middlewares/errorHandler.js";

export interface AppDependencies {
  readonly apiRouter: Router;
  readonly checkHealth?: () => Promise<Date>;
  readonly publicDir?: string;
}

const defaultPublicDir = fileURLToPath(new URL("../public", import.meta.url));

export function createApp({ apiRouter, checkHealth, publicDir = defaultPublicDir }: AppDependencies): Express {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { "upgrade-insecure-requests": process.env.NODE_ENV === "production" ? [] : null },
      },
    }),
  );
  app.use(express.json());
  app.use(express.static(publicDir));

  app.get("/api/health", async (_req, res) => {
    const date = checkHealth !== undefined ? await checkHealth() : new Date();

    res.status(200).json({ message: "API em execução", date });
  });

  app.use("/api", apiRouter);

  app.use((req, _res) => {
    throw new NotFoundError(`Rota ${req.method} ${req.originalUrl} não encontrada.`);
  });

  app.use(errorHandler);

  return app;
}
