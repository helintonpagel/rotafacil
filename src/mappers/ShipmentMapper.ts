import { Customer } from "../models/Customer.js";
import type { DeliveryMode } from "../models/DeliveryMode.js";
import { Shipment } from "../models/Shipment.js";
import type { ShipmentStatus } from "../models/ShipmentStatus.js";

export interface ShipmentRow {
  readonly id: number;
  readonly customer_id: number;
  readonly code: string;
  readonly weight_kg: number | string;
  readonly declared_value: number | string;
  readonly delivery_mode: DeliveryMode;
  readonly status: ShipmentStatus;
  readonly freight: number | string;
  readonly estimated_delivery_at: Date | string;
  readonly created_at: Date | string;
  readonly origin_street: string;
  readonly origin_number: string;
  readonly origin_complement: string | null;
  readonly origin_neighborhood: string;
  readonly origin_city: string;
  readonly origin_postal_code: string | null;
  readonly destination_street: string;
  readonly destination_number: string;
  readonly destination_complement: string | null;
  readonly destination_neighborhood: string;
  readonly destination_city: string;
  readonly destination_postal_code: string | null;
}

export interface ShipmentDetailsRow extends ShipmentRow {
  readonly customer_name: string;
  readonly customer_email: string;
}

export interface ShipmentWithCustomer {
  readonly shipment: Shipment;
  readonly customer: Customer;
}

export interface ShipmentPersistence {
  readonly customer_id: number;
  readonly code: string;
  readonly weight_kg: number;
  readonly declared_value: number;
  readonly delivery_mode: DeliveryMode;
  readonly status: ShipmentStatus;
  readonly freight: number;
  readonly estimated_delivery_at: Date;
  readonly created_at: Date;
  readonly origin_street: string;
  readonly origin_number: string;
  readonly origin_complement: string | null;
  readonly origin_neighborhood: string;
  readonly origin_city: string;
  readonly origin_postal_code: string | null;
  readonly destination_street: string;
  readonly destination_number: string;
  readonly destination_complement: string | null;
  readonly destination_neighborhood: string;
  readonly destination_city: string;
  readonly destination_postal_code: string | null;
}

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

export class ShipmentMapper {
  static toDomain(row: ShipmentRow): Shipment {
    return Shipment.reconstitute({
      id: row.id,
      customerId: row.customer_id,
      code: row.code,
      weightKg: Number(row.weight_kg),
      declaredValue: Number(row.declared_value),
      deliveryMode: row.delivery_mode,
      status: row.status,
      freight: Number(row.freight),
      estimatedDeliveryAt: toDate(row.estimated_delivery_at),
      createdAt: toDate(row.created_at),
      origin: {
        street: row.origin_street,
        number: row.origin_number,
        complement: row.origin_complement,
        neighborhood: row.origin_neighborhood,
        city: row.origin_city,
        postalCode: row.origin_postal_code,
      },
      destination: {
        street: row.destination_street,
        number: row.destination_number,
        complement: row.destination_complement,
        neighborhood: row.destination_neighborhood,
        city: row.destination_city,
        postalCode: row.destination_postal_code,
      },
    });
  }

  static toDetails(row: ShipmentDetailsRow): ShipmentWithCustomer {
    return {
      shipment: ShipmentMapper.toDomain(row),
      customer: Customer.reconstitute({
        id: row.customer_id,
        name: row.customer_name,
        email: row.customer_email,
      }),
    };
  }

  static toPersistence(shipment: Shipment): ShipmentPersistence {
    return {
      customer_id: shipment.customerId,
      code: shipment.code,
      weight_kg: shipment.weightKg,
      declared_value: shipment.declaredValue,
      delivery_mode: shipment.deliveryMode,
      status: shipment.status,
      freight: shipment.freight,
      estimated_delivery_at: shipment.estimatedDeliveryAt,
      created_at: shipment.createdAt,
      origin_street: shipment.origin.street,
      origin_number: shipment.origin.number,
      origin_complement: shipment.origin.complement,
      origin_neighborhood: shipment.origin.neighborhood,
      origin_city: shipment.origin.city,
      origin_postal_code: shipment.origin.postalCode,
      destination_street: shipment.destination.street,
      destination_number: shipment.destination.number,
      destination_complement: shipment.destination.complement,
      destination_neighborhood: shipment.destination.neighborhood,
      destination_city: shipment.destination.city,
      destination_postal_code: shipment.destination.postalCode,
    };
  }
}
