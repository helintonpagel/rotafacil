-- Instalação em banco novo. Não apaga nem migra tabelas existentes.
SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS rotafacil_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE rotafacil_db;

CREATE TABLE customers (
  id INT AUTO_INCREMENT PRIMARY KEY,

  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL,

  CONSTRAINT uk_customers_email UNIQUE (email)
) ENGINE=InnoDB;

CREATE TABLE shipments (
  id INT AUTO_INCREMENT PRIMARY KEY,

  customer_id INT NOT NULL,

  code VARCHAR(20) NOT NULL,
  weight_kg DECIMAL(10, 3) NOT NULL,
  declared_value DECIMAL(12, 2) NOT NULL,
  delivery_mode VARCHAR(20) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  freight DECIMAL(12, 2) NOT NULL,
  estimated_delivery_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL,

  origin_street VARCHAR(150) NOT NULL,
  origin_number VARCHAR(20) NOT NULL,
  origin_complement VARCHAR(100) NULL,
  origin_neighborhood VARCHAR(100) NOT NULL,
  origin_city VARCHAR(100) NOT NULL,
  origin_postal_code CHAR(8) NULL,

  destination_street VARCHAR(150) NOT NULL,
  destination_number VARCHAR(20) NOT NULL,
  destination_complement VARCHAR(100) NULL,
  destination_neighborhood VARCHAR(100) NOT NULL,
  destination_city VARCHAR(100) NOT NULL,
  destination_postal_code CHAR(8) NULL,

  CONSTRAINT uk_shipments_code UNIQUE (code),

  CONSTRAINT fk_shipments_customers
    FOREIGN KEY (customer_id)
    REFERENCES customers(id) ON DELETE RESTRICT ON UPDATE CASCADE,

  CONSTRAINT ck_shipments_weight_kg CHECK (weight_kg > 0),
  CONSTRAINT ck_shipments_declared_value CHECK (declared_value >= 0),
  CONSTRAINT ck_shipments_freight CHECK (freight >= 0),
  CONSTRAINT ck_shipments_delivery_mode CHECK (BINARY delivery_mode IN ('STANDARD', 'EXPRESS', 'PICKUP')),
  CONSTRAINT ck_shipments_status CHECK (BINARY status IN ('PENDING', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED')),
  CONSTRAINT ck_shipments_pickup_status CHECK (NOT (delivery_mode = 'PICKUP' AND status = 'IN_TRANSIT')),
  CONSTRAINT ck_shipments_estimate CHECK (estimated_delivery_at >= created_at),
  CONSTRAINT ck_shipments_pickup_quote CHECK (
    delivery_mode <> 'PICKUP' OR (freight = 0 AND estimated_delivery_at = created_at)
  ),
  CONSTRAINT ck_shipments_origin_postal_code CHECK (
    origin_postal_code IS NULL OR origin_postal_code REGEXP '^[0-9]{8}$'
  ),
  CONSTRAINT ck_shipments_destination_postal_code CHECK (
    destination_postal_code IS NULL OR destination_postal_code REGEXP '^[0-9]{8}$'
  ),

  INDEX idx_shipments_customer_id (customer_id),
  INDEX idx_shipments_created_at (created_at)
) ENGINE=InnoDB;

CREATE TABLE shipment_events (
  id INT AUTO_INCREMENT PRIMARY KEY,

  shipment_id INT NOT NULL,

  previous_status VARCHAR(20) NULL,
  resulting_status VARCHAR(20) NOT NULL,
  occurred_at DATETIME(3) NOT NULL,

  CONSTRAINT fk_shipment_events_shipments
    FOREIGN KEY (shipment_id)
    REFERENCES shipments(id) ON DELETE RESTRICT ON UPDATE CASCADE,

  -- O fluxo atual não permite retornar a um status já atingido.
  CONSTRAINT uk_shipment_events_result UNIQUE (shipment_id, resulting_status),
  CONSTRAINT ck_shipment_events_transition CHECK (
    CASE
      WHEN previous_status IS NULL THEN BINARY resulting_status = 'PENDING'
      WHEN BINARY previous_status = 'PENDING'
        THEN BINARY resulting_status IN ('IN_TRANSIT', 'DELIVERED', 'CANCELLED')
      WHEN BINARY previous_status = 'IN_TRANSIT' THEN BINARY resulting_status = 'DELIVERED'
      ELSE FALSE
    END
  ),

  INDEX idx_shipment_events_shipment_occurred (shipment_id, occurred_at, id)
) ENGINE=InnoDB;

CREATE TABLE notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,

  event_id INT NOT NULL,

  message VARCHAR(255) NOT NULL,
  generated_at DATETIME(3) NOT NULL,

  CONSTRAINT uk_notifications_event_id UNIQUE (event_id),

  CONSTRAINT fk_notifications_events
    FOREIGN KEY (event_id)
    REFERENCES shipment_events(id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE OR REPLACE VIEW vw_shipment_details AS
SELECT
  shipment.id,
  shipment.code,
  shipment.weight_kg,
  shipment.declared_value,
  shipment.delivery_mode,
  shipment.status,
  shipment.freight,
  shipment.estimated_delivery_at,
  shipment.created_at,

  shipment.origin_street,
  shipment.origin_number,
  shipment.origin_complement,
  shipment.origin_neighborhood,
  shipment.origin_city,
  shipment.origin_postal_code,

  shipment.destination_street,
  shipment.destination_number,
  shipment.destination_complement,
  shipment.destination_neighborhood,
  shipment.destination_city,
  shipment.destination_postal_code,

  customer.id AS customer_id,
  customer.name AS customer_name,
  customer.email AS customer_email
FROM shipments AS shipment
INNER JOIN customers AS customer ON shipment.customer_id = customer.id;

CREATE OR REPLACE VIEW vw_shipment_history AS
SELECT
  event.id AS event_id,
  event.shipment_id,
  event.previous_status,
  event.resulting_status,
  event.occurred_at,

  notification.id AS notification_id,
  shipment.customer_id,
  notification.message AS notification_message,
  notification.generated_at AS notification_generated_at
FROM shipment_events AS event
INNER JOIN shipments AS shipment ON shipment.id = event.shipment_id
LEFT JOIN notifications AS notification ON notification.event_id = event.id;
