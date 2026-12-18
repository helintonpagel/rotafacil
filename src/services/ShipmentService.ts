import { randomBytes } from "node:crypto";
import { BadRequestError, ConflictError, NotFoundError } from "../errors/index.js";
import type { ShipmentHistoryEntry } from "../mappers/ShipmentEventMapper.js";
import type { ShipmentWithCustomer } from "../mappers/ShipmentMapper.js";
import type { Address, AddressInput } from "../models/Address.js";
import type { Customer } from "../models/Customer.js";
import { DeliveryMode } from "../models/DeliveryMode.js";
import { Shipment } from "../models/Shipment.js";
import { ShipmentEvent } from "../models/ShipmentEvent.js";
import { ShipmentStatus } from "../models/ShipmentStatus.js";
import { enumValue } from "../models/validation.js";
import type { ShipmentEventContext } from "../observers/ShipmentObserver.js";
import { toCustomerDto } from "./CustomerService.js";
import type { CustomerDto } from "./CustomerService.js";

export interface AddressDto {
  readonly street: string;
  readonly number: string;
  readonly complement: string | null;
  readonly neighborhood: string;
  readonly city: string;
  readonly postalCode: string | null;
}

export interface ShipmentNotificationDto {
  readonly id: number;
  readonly customerId: number;
  readonly message: string;
  readonly generatedAt: string;
}

export interface ShipmentHistoryItemDto {
  readonly eventId: number;
  readonly previousStatus: ShipmentStatus | null;
  readonly resultingStatus: ShipmentStatus;
  readonly occurredAt: string;
  readonly notification: ShipmentNotificationDto | null;
}

export interface ShipmentSummaryDto {
  readonly id: number;
  readonly code: string;
  readonly customer: CustomerDto;
  readonly deliveryMode: DeliveryMode;
  readonly status: ShipmentStatus;
  readonly freight: number;
  readonly estimatedDeliveryAt: string;
  readonly createdAt: string;
  readonly allowedNextStatuses: readonly ShipmentStatus[];
}

export interface ShipmentDetailDto extends ShipmentSummaryDto {
  readonly weightKg: number;
  readonly declaredValue: number;
  readonly origin: AddressDto;
  readonly destination: AddressDto;
  readonly history: readonly ShipmentHistoryItemDto[];
}

export interface ShipmentListFilters {
  readonly status?: unknown;
  readonly deliveryMode?: unknown;
}

export interface ShipmentServicePort {
  getAll(filters?: ShipmentListFilters): Promise<ShipmentSummaryDto[]>;
  getByCode(code: string): Promise<ShipmentDetailDto>;
  create(payload: Record<string, unknown>): Promise<ShipmentDetailDto>;
  updateStatus(code: string, payload: Record<string, unknown>): Promise<ShipmentDetailDto>;
}

export interface ShipmentRepositoryPort<TTx> {
  findAll(): Promise<ShipmentWithCustomer[]>;
  findById(id: number, executor?: TTx): Promise<ShipmentWithCustomer | null>;
  findByCode(code: string, executor?: TTx): Promise<ShipmentWithCustomer | null>;
  findByCodeForUpdate(code: string, transaction: TTx): Promise<Shipment | null>;
  create(shipment: Shipment, executor: TTx): Promise<number>;
  updateStatus(shipment: Shipment, executor: TTx): Promise<boolean>;
}

export interface ShipmentEventRepositoryPort<TTx> {
  findHistoryByShipmentId(shipmentId: number, executor?: TTx): Promise<ShipmentHistoryEntry[]>;
  create(event: ShipmentEvent, executor: TTx): Promise<number>;
}

export interface CustomerLookupPort {
  getById(id: number): Promise<Customer>;
}

export interface ShipmentEventNotifier<TTx> {
  notify(context: ShipmentEventContext<TTx>): Promise<void>;
}

export type TransactionRunner<TTx> = <T>(callback: (transaction: TTx) => Promise<T>) => Promise<T>;

export interface ShipmentServiceDependencies<TTx> {
  readonly shipmentRepository: ShipmentRepositoryPort<TTx>;
  readonly shipmentEventRepository: ShipmentEventRepositoryPort<TTx>;
  readonly customerService: CustomerLookupPort;
  readonly eventPublisher: ShipmentEventNotifier<TTx>;
  readonly runInTransaction: TransactionRunner<TTx>;
  readonly generateCode?: () => string;
}

const MAX_CODE_GENERATION_ATTEMPTS = 3;

export function defaultGenerateShipmentCode(): string {
  return `RF-${randomBytes(3).toString("hex").toUpperCase()}`;
}

class CodeCollision extends Error {}

function isDuplicateEntryError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ER_DUP_ENTRY";
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function extractAddressInput(value: unknown, label: string): AddressInput {
  if (!isPlainObject(value)) {
    throw new BadRequestError(`Informe o endereço de ${label} como um objeto válido.`);
  }

  return {
    street: value.street as string,
    number: value.number as string,
    complement: value.complement as string | null | undefined,
    neighborhood: value.neighborhood as string,
    city: value.city as string,
    postalCode: value.postalCode as string | null | undefined,
  };
}

function toAddressDto(address: Address): AddressDto {
  return {
    street: address.street,
    number: address.number,
    complement: address.complement,
    neighborhood: address.neighborhood,
    city: address.city,
    postalCode: address.postalCode,
  };
}

function toHistoryItemDto(entry: ShipmentHistoryEntry): ShipmentHistoryItemDto {
  if (entry.event.id === null) {
    throw new RangeError("O evento do histórico precisa possuir identificador.");
  }

  return {
    eventId: entry.event.id,
    previousStatus: entry.event.previousStatus,
    resultingStatus: entry.event.resultingStatus,
    occurredAt: entry.event.occurredAt.toISOString(),
    notification:
      entry.notification !== null && entry.notification.id !== null
        ? {
            id: entry.notification.id,
            customerId: entry.notification.customerId,
            message: entry.notification.message,
            generatedAt: entry.notification.generatedAt.toISOString(),
          }
        : null,
  };
}

function toSummaryDto({ shipment, customer }: ShipmentWithCustomer): ShipmentSummaryDto {
  if (shipment.id === null) {
    throw new RangeError("A encomenda precisa possuir identificador.");
  }

  return {
    id: shipment.id,
    code: shipment.code,
    customer: toCustomerDto(customer),
    deliveryMode: shipment.deliveryMode,
    status: shipment.status,
    freight: shipment.freight,
    estimatedDeliveryAt: shipment.estimatedDeliveryAt.toISOString(),
    createdAt: shipment.createdAt.toISOString(),
    allowedNextStatuses: [...shipment.getAllowedNextStatuses()],
  };
}

function assertNotification(history: readonly ShipmentHistoryEntry[], eventId: number): void {
  if (!history.some((item) => item.event.id === eventId && item.notification?.eventId === eventId)) {
    throw new Error("Evento sem notificação. A operação deve ser revertida.");
  }
}

function toDetailDto(details: ShipmentWithCustomer, history: readonly ShipmentHistoryEntry[]): ShipmentDetailDto {
  return {
    ...toSummaryDto(details),
    weightKg: details.shipment.weightKg,
    declaredValue: details.shipment.declaredValue,
    origin: toAddressDto(details.shipment.origin),
    destination: toAddressDto(details.shipment.destination),
    history: history.map(toHistoryItemDto),
  };
}

function normalizeOptionalEnum<T extends Record<string, string>>(
  enumObject: T,
  rawValue: unknown,
  field: string,
): T[keyof T] | undefined {
  if (rawValue === undefined || rawValue === null) {
    return undefined;
  }

  if (typeof rawValue !== "string") {
    throw new BadRequestError(`Parâmetro '${field}' inválido.`);
  }

  const trimmed = rawValue.trim();

  if (trimmed === "") {
    return undefined;
  }

  try {
    return enumValue(enumObject, trimmed.toUpperCase(), field);
  } catch {
    throw new BadRequestError(
      `Parâmetro '${field}' inválido. Valores permitidos: ${Object.values(enumObject).join(", ")}.`,
    );
  }
}

export class ShipmentService<TTx = unknown> implements ShipmentServicePort {
  readonly #shipmentRepository: ShipmentRepositoryPort<TTx>;
  readonly #shipmentEventRepository: ShipmentEventRepositoryPort<TTx>;
  readonly #customerService: CustomerLookupPort;
  readonly #eventPublisher: ShipmentEventNotifier<TTx>;
  readonly #runInTransaction: TransactionRunner<TTx>;
  readonly #generateCode: () => string;

  constructor(deps: ShipmentServiceDependencies<TTx>) {
    this.#shipmentRepository = deps.shipmentRepository;
    this.#shipmentEventRepository = deps.shipmentEventRepository;
    this.#customerService = deps.customerService;
    this.#eventPublisher = deps.eventPublisher;
    this.#runInTransaction = deps.runInTransaction;
    this.#generateCode = deps.generateCode ?? defaultGenerateShipmentCode;
  }

  async getAll(filters: ShipmentListFilters = {}): Promise<ShipmentSummaryDto[]> {
    const statusFilter = normalizeOptionalEnum(ShipmentStatus, filters.status, "status");
    const modeFilter = normalizeOptionalEnum(DeliveryMode, filters.deliveryMode, "deliveryMode");

    const shipments = await this.#shipmentRepository.findAll();

    return shipments
      .filter((item) => {
        if (statusFilter !== undefined && item.shipment.status !== statusFilter) {
          return false;
        }

        if (modeFilter !== undefined && item.shipment.deliveryMode !== modeFilter) {
          return false;
        }

        return true;
      })
      .map(toSummaryDto);
  }

  async getByCode(code: string): Promise<ShipmentDetailDto> {
    const normalizedCode = code.trim().toUpperCase();
    return this.#runInTransaction(async (tx) => {
      const details = await this.#shipmentRepository.findByCode(normalizedCode, tx);

      if (details === null || details.shipment.id === null) {
        throw new NotFoundError(`Encomenda com código ${normalizedCode} não encontrada.`);
      }

      const history = await this.#shipmentEventRepository.findHistoryByShipmentId(details.shipment.id, tx);

      return toDetailDto(details, history);
    });
  }

  async create(payload: Record<string, unknown>): Promise<ShipmentDetailDto> {
    const origin = extractAddressInput(payload.origin, "origem");
    const destination = extractAddressInput(payload.destination, "destino");
    const deliveryMode =
      typeof payload.deliveryMode === "string" ? payload.deliveryMode.trim().toUpperCase() : payload.deliveryMode;
    const createdAt = new Date();

    const buildShipment = (code: string): Shipment => {
      try {
        return Shipment.create({
          code,
          customerId: payload.customerId as number,
          origin,
          destination,
          weightKg: payload.weightKg as number,
          declaredValue: payload.declaredValue as number,
          deliveryMode: deliveryMode as DeliveryMode,
          createdAt,
        });
      } catch (error) {
        if (error instanceof TypeError || error instanceof RangeError) {
          throw new BadRequestError(error.message);
        }

        throw error;
      }
    };

    const initialShipment = buildShipment(this.#generateCode());
    const customer = await this.#customerService.getById(initialShipment.customerId);

    for (let attempt = 1; attempt <= MAX_CODE_GENERATION_ATTEMPTS; attempt++) {
      const candidate = attempt === 1 ? initialShipment : buildShipment(this.#generateCode());

      try {
        return await this.#runInTransaction(async (transaction) => {
          const shipmentId = await this.#shipmentRepository.create(candidate, transaction).catch((error: unknown) => {
            if (isDuplicateEntryError(error)) throw new CodeCollision("Código repetido.", { cause: error });
            throw error;
          });
          const savedShipment = Shipment.reconstitute({
            id: shipmentId,
            code: candidate.code,
            customerId: candidate.customerId,
            origin: candidate.origin,
            destination: candidate.destination,
            weightKg: candidate.weightKg,
            declaredValue: candidate.declaredValue,
            deliveryMode: candidate.deliveryMode,
            status: candidate.status,
            freight: candidate.freight,
            estimatedDeliveryAt: candidate.estimatedDeliveryAt,
            createdAt: candidate.createdAt,
          });

          const creationEvent = ShipmentEvent.forCreation({
            shipmentId,
            occurredAt: savedShipment.createdAt,
          });
          const eventId = await this.#shipmentEventRepository.create(creationEvent, transaction);
          const savedEvent = ShipmentEvent.reconstitute({
            id: eventId,
            shipmentId,
            previousStatus: creationEvent.previousStatus,
            resultingStatus: creationEvent.resultingStatus,
            occurredAt: creationEvent.occurredAt,
          });

          await this.#eventPublisher.notify({
            shipment: savedShipment,
            event: savedEvent,
            transaction,
          });

          const history = await this.#shipmentEventRepository.findHistoryByShipmentId(shipmentId, transaction);

          assertNotification(history, eventId);
          return toDetailDto({ shipment: savedShipment, customer }, history);
        });
      } catch (error) {
        if (error instanceof CodeCollision && attempt < MAX_CODE_GENERATION_ATTEMPTS) {
          continue;
        }

        if (error instanceof CodeCollision) {
          throw new ConflictError("Não foi possível gerar um código único para a encomenda. Tente novamente.");
        }

        throw error;
      }
    }

    throw new ConflictError("Não foi possível gerar um código único para a encomenda.");
  }

  async updateStatus(code: string, payload: Record<string, unknown>): Promise<ShipmentDetailDto> {
    const rawStatus = payload.status;

    if (typeof rawStatus !== "string" || rawStatus.trim() === "") {
      throw new BadRequestError("Informe o campo status.");
    }

    let nextStatus: ShipmentStatus;

    try {
      nextStatus = enumValue(ShipmentStatus, rawStatus.trim().toUpperCase(), "status");
    } catch {
      throw new BadRequestError(`Status inválido. Valores permitidos: ${Object.values(ShipmentStatus).join(", ")}.`);
    }

    const normalizedCode = code.trim().toUpperCase();

    return this.#runInTransaction(async (transaction) => {
      const shipment = await this.#shipmentRepository.findByCodeForUpdate(normalizedCode, transaction);

      if (shipment === null || shipment.id === null) {
        throw new NotFoundError(`Encomenda com código ${normalizedCode} não encontrada.`);
      }

      let transition;

      try {
        transition = shipment.changeStatus(nextStatus);
      } catch (error) {
        if (error instanceof RangeError) {
          throw new ConflictError(error.message);
        }

        if (error instanceof TypeError) {
          throw new BadRequestError(error.message);
        }

        throw error;
      }

      if (!(await this.#shipmentRepository.updateStatus(shipment, transaction))) {
        throw new ConflictError("O status não foi atualizado. Consulte novamente a encomenda.");
      }

      const statusEvent = ShipmentEvent.forStatusChange({
        shipmentId: shipment.id,
        deliveryMode: shipment.deliveryMode,
        previousStatus: transition.previousStatus,
        resultingStatus: transition.resultingStatus,
      });
      const eventId = await this.#shipmentEventRepository.create(statusEvent, transaction);
      const savedEvent = ShipmentEvent.reconstitute({
        id: eventId,
        shipmentId: shipment.id,
        previousStatus: statusEvent.previousStatus,
        resultingStatus: statusEvent.resultingStatus,
        occurredAt: statusEvent.occurredAt,
      });

      await this.#eventPublisher.notify({
        shipment,
        event: savedEvent,
        transaction,
      });

      const details = await this.#shipmentRepository.findById(shipment.id, transaction);

      if (details === null) {
        throw new NotFoundError(`Encomenda com código ${normalizedCode} não encontrada.`);
      }

      const history = await this.#shipmentEventRepository.findHistoryByShipmentId(shipment.id, transaction);

      assertNotification(history, eventId);
      return toDetailDto(details, history);
    });
  }
}
