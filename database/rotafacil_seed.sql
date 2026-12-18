-- Executar uma vez após a criação das tabelas.
SET NAMES utf8mb4;
USE rotafacil_db;
START TRANSACTION;

INSERT INTO customers (id, name, email) VALUES
(1, 'Ana Souza', 'ana.souza@empresa.com.br'),
(2, 'Marcos Pereira', 'marcos.pereira@empresa.com.br'),
(3, 'Juliana Costa', 'juliana.costa@empresa.com.br'),
(4, 'Lucas Mendes', 'lucas.mendes@empresa.com.br');

COMMIT;
