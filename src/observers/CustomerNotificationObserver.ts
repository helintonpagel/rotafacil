import { DeliveryMode } from "../models/DeliveryMode.js";
import { Notification } from "../models/Notification.js";
import type { Shipment } from "../models/Shipment.js";
import type { ShipmentEvent } from "../models/ShipmentEvent.js";
import { ShipmentStatus } from "../models/ShipmentStatus.js";
import type { ShipmentEventContext, ShipmentObserver } from "./ShipmentObserver.js";

export interface NotificationWriter<TTx = unknown> {
  save(notification: Notification, transaction: TTx): Promise<Notification> | Notification;
}

export function buildNotificationMessage(
  shipment: Pick<Shipment, "code" | "deliveryMode">,
  event: ShipmentEvent,
): string {
  const { code, deliveryMode } = shipment;

  if (event.previousStatus === null) {
    if (deliveryMode === DeliveryMode.PICKUP) {
      return `Encomenda ${code} cadastrada e disponível para retirada no balcão.`;
    }

    return `Encomenda ${code} cadastrada e aguardando despacho.`;
  }

  if (event.resultingStatus === ShipmentStatus.IN_TRANSIT) {
    return `Encomenda ${code} saiu para entrega.`;
  }

  if (event.resultingStatus === ShipmentStatus.DELIVERED) {
    if (deliveryMode === DeliveryMode.PICKUP) {
      return `Encomenda ${code} foi retirada no balcão.`;
    }

    return `Encomenda ${code} foi entregue.`;
  }

  if (event.resultingStatus === ShipmentStatus.CANCELLED) {
    return `Encomenda ${code} foi cancelada.`;
  }
  throw new RangeError("Status sem mensagem de notificação definida.");
}

export class CustomerNotificationObserver<TTx = unknown> implements ShipmentObserver<TTx> {
  readonly #writer: NotificationWriter<TTx>;

  constructor(writer: NotificationWriter<TTx>) {
    this.#writer = writer;
  }

  async update({ shipment, event, transaction }: ShipmentEventContext<TTx>): Promise<void> {
    if (event.id === null) {
      throw new RangeError("O evento precisa estar persistido antes de gerar a notificação.");
    }

    if (transaction == null) throw new TypeError("Informe a transação da operação.");
    if (event.shipmentId !== shipment.id) throw new RangeError("O evento não pertence à encomenda.");

    const notification = Notification.create({
      eventId: event.id,
      customerId: shipment.customerId,
      message: buildNotificationMessage(shipment, event),
      generatedAt: event.occurredAt,
    });

    await this.#writer.save(notification, transaction);
  }
}
