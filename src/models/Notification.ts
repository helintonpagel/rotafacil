import { validId, requiredText, validDate } from "./validation.js";

export interface CreateNotificationInput {
  eventId: number;
  customerId: number;
  message: string;
  generatedAt?: Date;
}

export interface ReconstituteNotificationInput {
  id: number;
  eventId: number;
  customerId: number;
  message: string;
  generatedAt: Date;
}

export class Notification {
  readonly id: number | null;
  readonly eventId: number;
  readonly customerId: number;
  readonly message: string;

  #generatedAt: Date;

  private constructor(params: {
    id: number | null;
    eventId: number;
    customerId: number;
    message: string;
    generatedAt: Date;
  }) {
    this.id = params.id === null ? null : validId(params.id, "identificador da notificação");
    this.eventId = validId(params.eventId, "evento");
    this.customerId = validId(params.customerId, "cliente");
    this.message = requiredText(params.message, "mensagem", 255);
    this.#generatedAt = validDate(params.generatedAt, "data e hora de geração");

    Object.freeze(this);
  }

  static create(input: CreateNotificationInput): Notification {
    return new Notification({
      id: null,
      eventId: input.eventId,
      customerId: input.customerId,
      message: input.message,
      generatedAt: input.generatedAt ?? new Date(),
    });
  }

  static reconstitute(input: ReconstituteNotificationInput): Notification {
    return new Notification({
      id: input.id,
      eventId: input.eventId,
      customerId: input.customerId,
      message: input.message,
      generatedAt: input.generatedAt,
    });
  }

  get generatedAt(): Date {
    return new Date(this.#generatedAt.getTime());
  }
}
