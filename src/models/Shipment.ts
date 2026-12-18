import type { ShipmentState } from "../states/ShipmentState.js";
import { shipmentStates } from "../states/shipmentStates.js";
import { deliveryStrategies } from "../strategies/deliveryStrategies.js";
import { Address } from "./Address.js";
import type { AddressInput } from "./Address.js";
import { DeliveryMode } from "./DeliveryMode.js";
import { ShipmentStatus } from "./ShipmentStatus.js";
import { enumValue, validMoney, validId, validWeight, requiredText, validDate } from "./validation.js";

export interface CreateShipmentInput {
  code: string;
  customerId: number;
  origin: Address | AddressInput;
  destination: Address | AddressInput;
  weightKg: number;
  declaredValue: number;
  deliveryMode: DeliveryMode;
  createdAt?: Date;
}

export interface ReconstituteShipmentInput extends CreateShipmentInput {
  freight: number;
  estimatedDeliveryAt: Date;
  id: number;
  status: ShipmentStatus;
  createdAt: Date;
}

export interface StatusTransitionResult {
  previousStatus: ShipmentStatus;
  resultingStatus: ShipmentStatus;
}

function toAddress(value: Address | AddressInput): Address {
  if (value instanceof Address) {
    return value;
  }

  return Address.create(value);
}

export class Shipment {
  readonly id: number | null;
  readonly code: string;
  readonly customerId: number;
  readonly origin: Address;
  readonly destination: Address;
  readonly weightKg: number;
  readonly declaredValue: number;
  readonly deliveryMode: DeliveryMode;
  readonly freight: number;

  #state: ShipmentState;
  #estimatedDeliveryAt: Date;
  #createdAt: Date;

  private constructor(source: { input: CreateShipmentInput } | { saved: ReconstituteShipmentInput }) {
    const saved = "saved" in source ? source.saved : null;
    const params = "input" in source ? source.input : source.saved;
    this.id = saved ? validId(saved.id, "identificador da encomenda") : null;
    this.code = requiredText(params.code, "código", 20);
    this.customerId = validId(params.customerId, "cliente");
    this.origin = toAddress(params.origin);
    this.destination = toAddress(params.destination);
    this.weightKg = validWeight(params.weightKg);
    this.declaredValue = validMoney(params.declaredValue, "valor declarado");
    this.deliveryMode = enumValue(DeliveryMode, params.deliveryMode, "modalidade");
    this.#createdAt = validDate(saved ? saved.createdAt : (params.createdAt ?? new Date()), "data de criação");
    // O histórico conserva os valores contratados, mesmo se as tarifas mudarem.
    const quote =
      saved ??
      deliveryStrategies[this.deliveryMode].calculate({
        weightKg: this.weightKg,
        declaredValue: this.declaredValue,
        createdAt: this.createdAt,
      });
    this.freight = validMoney(quote.freight, "frete");
    this.#estimatedDeliveryAt = validDate(quote.estimatedDeliveryAt, "previsão de entrega");
    const status = saved ? enumValue(ShipmentStatus, saved.status, "status") : ShipmentStatus.PENDING;

    if (this.deliveryMode === DeliveryMode.PICKUP && status === ShipmentStatus.IN_TRANSIT) {
      throw new RangeError("Encomendas na modalidade PICKUP não podem possuir status IN_TRANSIT.");
    }

    this.#state = shipmentStates[status];
    Object.freeze(this);
  }

  static create(input: CreateShipmentInput): Shipment {
    return new Shipment({ input });
  }

  static reconstitute(input: ReconstituteShipmentInput): Shipment {
    return new Shipment({ saved: input });
  }

  get status(): ShipmentStatus {
    return this.#state.status;
  }

  get estimatedDeliveryAt(): Date {
    return new Date(this.#estimatedDeliveryAt.getTime());
  }

  get createdAt(): Date {
    return new Date(this.#createdAt.getTime());
  }

  getAllowedNextStatuses(): readonly ShipmentStatus[] {
    return this.#state.getAllowedNextStatuses(this.deliveryMode);
  }

  changeStatus(nextStatus: ShipmentStatus): StatusTransitionResult {
    const targetStatus = enumValue(ShipmentStatus, nextStatus, "status");
    const allowed = this.getAllowedNextStatuses();

    if (!allowed.includes(targetStatus)) {
      throw new RangeError(
        `Transição de ${this.status} para ${targetStatus} não é permitida na modalidade ${this.deliveryMode}.`,
      );
    }

    const previousStatus = this.status;
    this.#state = shipmentStates[targetStatus];

    return {
      previousStatus,
      resultingStatus: targetStatus,
    };
  }
}
