# Integração da persistência

Use os scripts SQL do repositório e a seed de clientes. Copie `.env.example` para `.env` apenas se necessário. Configure DB_USER, DB_PASS e os demais valores. DB_PASS deve existir e aceita senha vazia. Use TZ=America/Sao_Paulo. Os valores DATETIME(3) representam a hora local de Brasília.

## Contratos dos repositórios

- Importe `withTransaction` e `myPool` de `src/config/database.ts`. Os imports anteriores de `myPool.ts` continuam válidos. O pool é único.
- Leituras aceitam um executor opcional. Dentro de uma transação passe a conexão recebida pelo callback a todas as chamadas. As gravações e `findByCodeForUpdate` exigem uma `PoolConnection`.
- `create(entidade, tx)` retorna o ID. `save(entidade, tx)` insere e retorna a entidade com ID. Escolha um dos dois por inserção. Os modelos também representam objetos novos, portanto verifique se o ID está presente antes de usá-lo como número.
- `findByCode` e `findById` de ShipmentRepository retornam `{ shipment, customer }` ou `null`. Já `findByCodeForUpdate` retorna a própria encomenda ou `null`.
- Configure uma única instância de `CustomerNotificationObserver` com o NotificationRepository no publisher tipado com PoolConnection. Aguarde `notify` dentro do callback. Não insira uma segunda notificação no serviço.
- Para a consulta detalhada, utilize `findHistoryByShipmentId` do ShipmentEventRepository. A notificação pode ser nula para permitir diagnóstico de inconsistências.

## Cadastro no serviço

O exemplo assume que o serviço já configurou os repositórios, o publisher e os erros. Gere o código com até 20 caracteres. Construa o input explicitamente e use a data do servidor.

```ts
return withTransaction(async (tx) => {
  const customer = await customers.findById(input.customerId, tx);
  if (!customer) throw new NotFoundError("Cliente não encontrado.");

  const shipment = await shipments.save(Shipment.create(input), tx);
  if (shipment.id === null) throw new Error("Encomenda sem identificador.");
  const event = await events.save(
    ShipmentEvent.forCreation({ shipmentId: shipment.id, occurredAt: shipment.createdAt }),
    tx,
  );
  await publisher.notify({ shipment, event, transaction: tx });
  return shipment;
});
```

## Alteração de status

```ts
return withTransaction(async (tx) => {
  const shipment = await shipments.findByCodeForUpdate(code, tx);
  if (!shipment || shipment.id === null) throw new NotFoundError("Encomenda não encontrada.");
  const change = shipment.changeStatus(nextStatus);
  if (!(await shipments.updateStatus(shipment, tx))) throw new Error("Falha ao atualizar o status.");
  const event = await events.save(
    ShipmentEvent.forStatusChange({
      shipmentId: shipment.id,
      deliveryMode: shipment.deliveryMode,
      ...change,
    }),
    tx,
  );
  await publisher.notify({ shipment, event, transaction: tx });
  return shipment;
});
```

Descarte a instância modificada em memória se a operação falhar. Não capture falhas dentro da transação sem relançá-las. A conexão é liberada pelo helper. Encerre o pool apenas ao desligar a aplicação.

## Verificação

```bash
npm run check
npm run build
node --env-file=.env --import tsx --test tests/repositories/persistence.integration.ts
```

O último comando usa o banco configurado. Execute em uma base de teste com a seed. O teste provoca rollback e pode consumir números AUTO_INCREMENT. Os testes unitários não dependem da existência de um banco.
