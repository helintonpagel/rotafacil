export interface DeliveryInput {
  readonly weightKg: number;
  readonly declaredValue: number;
  readonly createdAt: Date;
}

export interface DeliveryQuote {
  readonly freight: number;
  readonly estimatedDeliveryAt: Date;
}

export interface DeliveryStrategy {
  calculate(input: DeliveryInput): DeliveryQuote;
}
