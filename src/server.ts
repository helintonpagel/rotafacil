import { app } from "./bootstrap.js";
import { env } from "./config/env.js";
import { myPool } from "./config/database.js";

const GREEN = "\x1b[32m";
const BLUE = "\x1b[34m";
const RESET = "\x1b[0m";

try {
  await myPool.query("SELECT 1");

  const server = app.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(
      `${GREEN}Servidor em execução em http://localhost:${env.port} (MariaDB na porta ${env.db.port}).${RESET}`,
    );
  });

  const shutdown = (): void => {
    server.close(async () => {
      try {
        await myPool.end();
        // eslint-disable-next-line no-console
        console.log(`${BLUE}Servidor e conexão com o banco encerrados.${RESET}`);
        process.exit(0);
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error("Erro ao encerrar o pool do banco de dados:", error);
        process.exit(1);
      }
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
} catch (error) {
  // eslint-disable-next-line no-console
  console.error("Falha ao iniciar o servidor:", error);
  process.exit(1);
}
