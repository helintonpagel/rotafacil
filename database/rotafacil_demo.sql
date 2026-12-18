-- Opcional. Executar uma vez após a seed, antes de usar a aplicação.
SET NAMES utf8mb4;
USE rotafacil_db;
START TRANSACTION;

INSERT INTO shipments (
  id,
  customer_id,
  code,
  weight_kg,
  declared_value,
  delivery_mode,
  status,
  freight,
  estimated_delivery_at,
  created_at,
  origin_street,
  origin_number,
  origin_complement,
  origin_neighborhood,
  origin_city,
  origin_postal_code,
  destination_street,
  destination_number,
  destination_complement,
  destination_neighborhood,
  destination_city,
  destination_postal_code
) VALUES
(
  1,
  1, -- Ana Souza
  'RF-202601',
  2.500,
  150.00,
  'STANDARD',
  'IN_TRANSIT',
  19.00, -- 10,00 + 3,00 * 2,5 + 1% de 150,00
  '2026-12-21 23:59:59', -- 5 dias úteis após seg 14/12/2026
  '2026-12-14 09:30:00',
  'Rua Marechal Deodoro',
  '210',
  'Sala 3',
  'Centro',
  'Bento Gonçalves',
  '95700018',
  'Avenida Planalto',
  '845',
  NULL,
  'São Bento',
  'Bento Gonçalves',
  '95703122'
),
(
  2,
  2, -- Marcos Pereira
  'RF-202602',
  1.200,
  200.00,
  'EXPRESS',
  'DELIVERED',
  37.40, -- 20,00 + 7,00 * 1,2 + 2% de 200,00 + 5,00
  '2026-12-16 23:59:59', -- 1 dia útil após ter 15/12/2026
  '2026-12-15 10:00:00',
  'Rua Saldanha Marinho',
  '510',
  NULL,
  'Centro',
  'Bento Gonçalves',
  '95700084',
  'Rua Olavo Bilac',
  '120',
  'Apto 202',
  'Cidade Alta',
  'Bento Gonçalves',
  '95700368'
),
(
  3,
  3, -- Juliana Costa
  'RF-202603',
  0.800,
  80.00,
  'PICKUP',
  'PENDING',
  0.00, -- Retirada no balcão
  '2026-12-16 15:00:00', -- Disponível no instante do cadastramento
  '2026-12-16 15:00:00',
  'Rua Assis Brasil',
  '400',
  'Depósito 2',
  'Centro',
  'Bento Gonçalves',
  '95700028',
  'Rua Cândido Costa',
  '65',
  'Balcão RotaFácil',
  'Centro',
  'Bento Gonçalves',
  '95700130'
);

INSERT INTO shipment_events (id, shipment_id, previous_status, resulting_status, occurred_at) VALUES
(1, 1, NULL, 'PENDING', '2026-12-14 09:30:00'),
(2, 1, 'PENDING', 'IN_TRANSIT', '2026-12-14 14:15:00'),
(3, 2, NULL, 'PENDING', '2026-12-15 10:00:00'),
(4, 2, 'PENDING', 'IN_TRANSIT', '2026-12-15 13:20:00'),
(5, 2, 'IN_TRANSIT', 'DELIVERED', '2026-12-16 11:45:00'),
(6, 3, NULL, 'PENDING', '2026-12-16 15:00:00');

INSERT INTO notifications (event_id, message, generated_at) VALUES
(1, 'Encomenda RF-202601 cadastrada e aguardando despacho.', '2026-12-14 09:30:00'),
(2, 'Encomenda RF-202601 saiu para entrega.', '2026-12-14 14:15:00'),
(3, 'Encomenda RF-202602 cadastrada e aguardando despacho.', '2026-12-15 10:00:00'),
(4, 'Encomenda RF-202602 saiu para entrega.', '2026-12-15 13:20:00'),
(5, 'Encomenda RF-202602 foi entregue.', '2026-12-16 11:45:00'),
(6, 'Encomenda RF-202603 cadastrada e disponível para retirada no balcão.', '2026-12-16 15:00:00');

COMMIT;
