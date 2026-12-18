# Decisões de Projeto — RotaFácil

## 1. Funcionalidades implementadas

- [x] Cadastro de encomendas com cliente existente, endereços, peso, valor declarado e modalidade.
- [x] Listagem, busca por cliente ou código, filtros por status e modalidade e consulta do histórico.
- [x] Atualização de status conforme a modalidade, com cancelamento restrito a encomendas pendentes.
- [x] Cálculo de frete e previsão, registro de eventos, notificação simulada e registro de auditoria no terminal.

## 2. Como executar e testar

**API.** Com Node.js 24 e MariaDB, execute `npm ci`, configure o `.env` a partir do exemplo e carregue o esquema e a seed conforme o [README](README.md). Execute `npm run build` e `npm start`.

**Web.** Abra [http://localhost:3000](http://localhost:3000). O Express disponibiliza os arquivos de `public/` na mesma porta da API.

1. Cadastre uma encomenda expressa de 2 kg e valor declarado de R$ 100,00. O frete deve ser R$ 41,00.
2. Despache a encomenda e verifique que somente a entrega permanece disponível.
3. Confirme a entrega e consulte o histórico. Deve haver três eventos e uma notificação por evento.

## 3. Padrões de projeto escolhidos

### 1. Strategy — Comportamental

**Aplicação na API.** Em `src/models/Shipment.ts`, o cadastro seleciona uma implementação de `DeliveryStrategy` pelo mapa de `src/strategies/deliveryStrategies.ts`. As classes `StandardDeliveryStrategy`, `ExpressDeliveryStrategy` e `PickupDeliveryStrategy` implementam `calculate`.

**Problema.** Taxas, percentuais e prazos variam juntos. A retirada, por exemplo, é gratuita e fica disponível no instante do cadastro.

**Justificativa.** Um bloco condicional no construtor misturaria as três fórmulas com a validação da encomenda. As estratégias permitem testar cada cálculo isoladamente. O mapa tipado exige uma implementação para cada modalidade. A reconstituição preserva o frete e a previsão gravados.

### 2. State — Comportamental

**Aplicação na API.** `Shipment` mantém o estado atual e delega `getAllowedNextStatuses` pelo contrato `src/states/ShipmentState.ts`. O mapa em `src/states/shipmentStates.ts` associa os status a `PendingState`, `InTransitState` e duas instâncias de `FinalState`.

**Problema.** A possibilidade de despacho, retirada, entrega ou cancelamento depende do estado atual e da modalidade. Uma encomenda em trânsito já não pode ser cancelada.

**Justificativa.** Cada estado define as suas saídas. A mesma regra orienta a validação de `changeStatus` e os botões disponibilizados na Web. Entregue e cancelada têm status distintos e compartilham o comportamento final sem transições.

### 3. Observer — Comportamental

**Aplicação na API.** Em `src/bootstrap.ts`, o publicador `ShipmentEventPublisher` recebe as inscrições de `CustomerNotificationObserver` e `AuditLogObserver`. O contrato `ShipmentObserver` está em `src/observers/ShipmentObserver.ts`. O `ShipmentService` chama `notify` após inserir cada evento, ainda dentro da transação.

**Problema.** Cadastro e mudança de status disparam as mesmas ações. A notificação deve referenciar o ID do evento recém-gravado.

**Justificativa.** As inscrições evitam repetir as chamadas concretas nos dois fluxos. O publicador aguarda os observadores em sequência e propaga falhas. A notificação utiliza a mesma conexão da operação. Se faltar a notificação ou ocorrer uma falha, o serviço reverte as gravações. A saída de auditoria no terminal registra o processamento e pode permanecer visível após um rollback.
