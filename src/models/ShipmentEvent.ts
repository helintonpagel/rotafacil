import { DeliveryMode } from "./DeliveryMode.js";
import { allowedTransitionsFor } from "./transitions.js";
import { ShipmentStatus } from "./ShipmentStatus.js";
import { enumValue, validId, validDate } from "./validation.js";

export interface CreationEventInput {
  shipmentId: number;
  occurredAt?: Date;
}

export interface StatusChangeEventInput {
  deliveryMode: DeliveryMode;
  shipmentId: number;
  previousStatus: ShipmentStatus;
  resultingStatus: ShipmentStatus;
  occurredAt?: Date;
}

export interface ReconstituteShipmentEventInput {
  id: number;
  shipmentId: number;
  previousStatus: ShipmentStatus | null;
  resultingStatus: ShipmentStatus;
  occurredAt: Date;
}

export class ShipmentEvent {
  readonly id: number | null;
  readonly shipmentId: number;
  readonly previousStatus: ShipmentStatus | null;
  readonly resultingStatus: ShipmentStatus;

  #occurredAt: Date;

  private constructor(params: {
    id: number | null;
    shipmentId: number;
    previousStatus: ShipmentStatus | null;
    resultingStatus: ShipmentStatus;
    occurredAt: Date;
  }) {
    this.id = params.id === null ? null : validId(params.id, "identificador do evento");
    this.shipmentId = validId(params.shipmentId, "encomenda");

    const resultingStatus = enumValue(ShipmentStatus, params.resultingStatus, "status resultante");
    const previousStatus =
      params.previousStatus === null ? null : enumValue(ShipmentStatus, params.previousStatus, "status anterior");

    if (previousStatus === null && resultingStatus !== ShipmentStatus.PENDING) {
      throw new RangeError("Evento de cadastramento deve possuir status resultante PENDING.");
    }

    // Na leitura, o evento histórico não traz a modalidade da encomenda.
    if (
      previousStatus !== null &&
      !Object.values(DeliveryMode).some((mode) => allowedTransitionsFor(mode, previousStatus).includes(resultingStatus))
    ) {
      throw new RangeError("Transição de status inválida para o evento.");
    }

    this.previousStatus = previousStatus;
    this.resultingStatus = resultingStatus;
    this.#occurredAt = validDate(params.occurredAt, "data e hora de ocorrência");

    Object.freeze(this);
  }

  static forCreation(input: CreationEventInput): ShipmentEvent {
    return new ShipmentEvent({
      id: null,
      shipmentId: input.shipmentId,
      previousStatus: null,
      resultingStatus: ShipmentStatus.PENDING,
      occurredAt: input.occurredAt ?? new Date(),
    });
  }

  static forStatusChange(input: StatusChangeEventInput): ShipmentEvent {
    const mode = enumValue(DeliveryMode, input.deliveryMode, "modalidade");
    const previousStatus = enumValue(ShipmentStatus, input.previousStatus, "status anterior");
    const resultingStatus = enumValue(ShipmentStatus, input.resultingStatus, "status resultante");

    if (!allowedTransitionsFor(mode, previousStatus).includes(resultingStatus)) {
      throw new RangeError("Transição incompatível com a modalidade.");
    }

    return new ShipmentEvent({
      id: null,
      shipmentId: input.shipmentId,
      previousStatus,
      resultingStatus,
      occurredAt: input.occurredAt ?? new Date(),
    });
  }

  static reconstitute(input: ReconstituteShipmentEventInput): ShipmentEvent {
    return new ShipmentEvent({
      id: input.id,
      shipmentId: input.shipmentId,
      previousStatus: input.previousStatus,
      resultingStatus: input.resultingStatus,
      occurredAt: input.occurredAt,
    });
  }

  get occurredAt(): Date {
    return new Date(this.#occurredAt.getTime());
  }
}
