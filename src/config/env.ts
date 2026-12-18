function required(key: string): string {
  const value = process.env[key];
  if (value === undefined || (key !== "DB_PASS" && !value.trim())) {
    throw new Error(`Variável de ambiente obrigatória ausente ou vazia: ${key}`);
  }
  // Uma senha vazia é válida em instalações locais. Não remova espaços da senha.
  return key === "DB_PASS" ? value : value.trim();
}

function port(key: string): number {
  const value = required(key);
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 65535) {
    throw new RangeError(`Variável de ambiente ${key} deve ser uma porta válida (1-65535).`);
  }
  return Number(value);
}

const tz = process.env.TZ?.trim() || "America/Sao_Paulo";
if (tz !== "America/Sao_Paulo") {
  throw new RangeError("Use TZ=America/Sao_Paulo para calcular e persistir os prazos no horário de Brasília.");
}
process.env.TZ = tz;

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV?.trim() || "development",
  tz,
  port: port("PORT"),
  db: Object.freeze({
    host: required("DB_HOST"),
    port: port("DB_PORT"),
    user: required("DB_USER"),
    pass: required("DB_PASS"),
    name: required("DB_NAME"),
  }),
});
