import { allowedTransitionsFor } from "../models/transitions.js";
import type { ShipmentEventContext, ShipmentObserver } from "./ShipmentObserver.js";

export class ShipmentEventPublisher<TTx = unknown> {
  readonly #observers = new Set<ShipmentObserver<TTx>>();

  subscribe(observer: ShipmentObserver<TTx>): void {
    this.#observers.add(observer);
  }

  unsubscribe(observer: ShipmentObserver<TTx>): void {
    this.#observers.delete(observer);
  }

  async notify(context: ShipmentEventContext<TTx>): Promise<void> {
    const { shipment, event, transaction } = context;
    if (transaction == null) throw new TypeError("Informe a transação da operação.");
    if (event.id === null) throw new RangeError("O evento precisa estar persistido.");
    if (event.shipmentId !== shipment.id) throw new RangeError("O evento não pertence à encomenda.");
    if (event.resultingStatus !== shipment.status) throw new RangeError("Status resultante divergente da encomenda.");
    if (
      event.previousStatus !== null &&
      !allowedTransitionsFor(shipment.deliveryMode, event.previousStatus).includes(event.resultingStatus)
    ) {
      throw new RangeError("Transição incompatível com a modalidade.");
    }

    // Os observadores recebem dados da operação, sem permissão para mudar o status.
    const { id, code, customerId, deliveryMode, status } = shipment;
    const snapshot = Object.freeze({
      shipment: Object.freeze({ id, code, customerId, deliveryMode, status }),
      event,
      transaction,
    });

    // Alterações nas inscrições só afetam a próxima publicação.
    for (const observer of [...this.#observers]) {
      await observer.update(snapshot);
    }
  }
}
