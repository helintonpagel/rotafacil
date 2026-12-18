# RotaFácil — Regras de Negócio e Requisitos

## Asserções Estruturais

### Vocabulário

- **Encomenda:** Volume confiado à empresa para transporte ou retirada.
- **Cliente:** Pessoa para a qual é prestado o serviço de entrega.
- **Endereço:** Local de origem ou de destino de uma encomenda. Na retirada no balcão, o destino identifica o ponto de retirada.
- **Modalidade:** Classificação da entrega de uma encomenda que determina suas condições de atendimento.
- **Status:** Situação de uma encomenda em relação ao seu atendimento.
- **Evento:** Registro do cadastramento de uma encomenda ou de uma alteração de seu status.
- **Notificação:** Comunicação destinada a informar o cliente sobre uma ocorrência.

### Fatos Base

#### Atributos

- Encomenda possui código.
- Encomenda possui peso.
- Encomenda possui valor declarado.
- Encomenda possui modalidade.
- Encomenda possui status.
- Encomenda possui data e hora de criação.
- Endereço possui logradouro.
- Endereço possui número.
- Endereço possui complemento.
- Endereço possui bairro.
- Endereço possui cidade.
- Endereço possui CEP.
- Cliente possui nome.
- Cliente possui e-mail.
- Evento possui data e hora de ocorrência.
- Evento possui status anterior.
- Evento possui status resultante.
- Notificação possui mensagem.
- Notificação possui data e hora de geração.

#### Participações

- Encomenda pertence a cliente.
- Encomenda possui endereço de origem.
- Encomenda possui endereço de destino.
- Evento refere-se a encomenda.
- Notificação decorre de evento.

### Fatos Derivados

- Notificação destina-se a cliente.
- Encomenda possui frete.
- Encomenda possui data e hora previstas para entrega ou disponibilização para retirada.

## Asserções de Ação

### Restrições de Integridade

#### Obrigatoriedade

- Cada encomenda deve possuir exatamente um código.
- Cada encomenda deve possuir exatamente um peso.
- Cada encomenda deve possuir exatamente um valor declarado.
- Cada encomenda deve possuir exatamente uma modalidade.
- Cada encomenda deve possuir exatamente um status.
- Cada encomenda deve possuir exatamente uma data e hora de criação.
- Cada endereço deve possuir exatamente um logradouro.
- Cada endereço deve possuir exatamente um número, admitindo a indicação de que não possui numeração.
- Cada endereço pode possuir no máximo um complemento.
- Cada endereço deve possuir exatamente um bairro.
- Cada endereço deve possuir exatamente uma cidade.
- Cada endereço pode possuir no máximo um CEP.
- Cada cliente deve possuir exatamente um nome.
- Cada cliente deve possuir exatamente um e-mail.
- Cada evento deve possuir exatamente uma data e hora de ocorrência.
- Cada evento pode possuir no máximo um status anterior.
- Cada evento deve possuir exatamente um status resultante.
- Cada notificação deve possuir exatamente uma mensagem.
- Cada notificação deve possuir exatamente uma data e hora de geração.

#### Cardinalidade

- Cada encomenda deve pertencer a exatamente um cliente.
- Cada encomenda deve possuir exatamente um endereço de origem.
- Cada encomenda deve possuir exatamente um endereço de destino.
- Cada evento deve referir-se a exatamente uma encomenda.
- Cada notificação deve destinar-se a exatamente um cliente.
- Cada notificação deve decorrer de exatamente um evento.

#### Unicidade

- Duas encomendas distintas não podem possuir o mesmo código.
- Dois clientes distintos não podem possuir o mesmo e-mail.

#### Domínio de Valores e Consistência

- O peso de cada encomenda deve ser expresso em quilogramas.
- O peso de cada encomenda deve ser superior a zero.
- O peso de cada encomenda deve possuir no máximo três casas decimais.
- O peso de cada encomenda não pode exceder 9.999.999,999 kg.
- O valor declarado de cada encomenda deve ser expresso em reais.
- O valor declarado de cada encomenda deve ser maior ou igual a zero.
- O valor declarado de cada encomenda deve possuir no máximo duas casas decimais.
- O valor declarado de cada encomenda não pode exceder R$ 9.999.999.999,99.
- A modalidade de cada encomenda deve ser `STANDARD`, `EXPRESS` ou `PICKUP`.
- O status de cada encomenda deve ser `PENDING`, `IN_TRANSIT`, `DELIVERED` ou `CANCELLED`.
- O status resultante de cada evento deve corresponder ao status da encomenda imediatamente após a operação registrada.
- Somente o primeiro evento de cada encomenda pode omitir o status anterior.
- Nos demais eventos, o status anterior deve coincidir com o status resultante do evento imediatamente precedente da mesma encomenda.

#### Estado

- Cada encomenda deve possuir status `PENDING` ao ser cadastrada.
- Somente são permitidas as transições indicadas na tabela abaixo. Os estados `DELIVERED` e `CANCELLED` são finais.

| Modalidade                                 | Status anterior | Status permitido            |
| ------------------------------------------ | --------------- | --------------------------- |
| Padrão (`STANDARD`) e Expressa (`EXPRESS`) | `PENDING`       | `IN_TRANSIT` ou `CANCELLED` |
| Padrão e Expressa                          | `IN_TRANSIT`    | `DELIVERED`                 |
| Retirada no balcão (`PICKUP`)              | `PENDING`       | `DELIVERED` ou `CANCELLED`  |

Na modalidade `PICKUP`, `DELIVERED` indica que o cliente retirou a encomenda.

- A data e a hora de criação devem permanecer inalteradas.
- O frete deve permanecer igual ao calculado no cadastramento.
- A previsão deve permanecer igual à calculada no cadastramento.

### Reações a Eventos

- O cadastramento de uma encomenda deve gerar exatamente um evento sem status anterior e com status resultante `PENDING`.
- Cada alteração de status deve gerar exatamente um evento com os status anterior e resultante da alteração.
- Cada evento deve gerar exatamente uma notificação.

## Derivações

### Destinatário

- Cada notificação destina-se ao cliente da encomenda à qual se refere o evento que lhe deu origem.

### Frete

| Modalidade | Cálculo em reais, com peso em kg e valor declarado em reais      |
| ---------- | ---------------------------------------------------------------- |
| `STANDARD` | 10,00 + 3,00 × peso + 1% do valor declarado                      |
| `EXPRESS`  | 20,00 + 7,00 × peso + 2% do valor declarado + 5,00 de prioridade |
| `PICKUP`   | 0,00                                                             |

- Se houver fração de centavo, o frete final deve ser arredondado para o centavo mais próximo. Meio centavo arredonda para cima.

### Previsão de entrega ou disponibilização para retirada

Para o cálculo, contam-se os dias de segunda a sexta-feira, inclusive feriados, a partir do dia seguinte ao cadastramento, no horário de Brasília.

| Modalidade | Previsão                                                      |
| ---------- | ------------------------------------------------------------- |
| `STANDARD` | Às 23:59:59 do quinto dia contado                             |
| `EXPRESS`  | Às 23:59:59 do primeiro dia contado                           |
| `PICKUP`   | No instante do cadastramento, para disponibilização no balcão |

## Requisitos Funcionais

### Clientes

- RF-01 — Permitir selecionar, no formulário de cadastro, um dos clientes existentes.

### Encomendas

- RF-02 — Permitir cadastrar uma encomenda informando cliente, origem, destino, peso, valor declarado e modalidade. A API deve gerar o código e registrar a data e a hora de criação.
- RF-03 — Calcular e apresentar o frete e a previsão conforme a modalidade no cadastramento.
- RF-04 — Permitir listar as encomendas com código, cliente, modalidade e status.
- RF-05 — Permitir consultar os dados de uma encomenda pelo código, incluindo frete, previsão e histórico em ordem de ocorrência.
- RF-06 — Permitir alterar o status de uma encomenda, oferecendo na interface apenas as transições válidas, inclusive o cancelamento enquanto pendente.

### Histórico e Notificações

- RF-07 — Registrar no histórico o evento de cada cadastramento ou alteração de status bem-sucedida.
- RF-08 — Simular a notificação ao cliente exibindo a mensagem de cada evento no histórico da encomenda, sem envio externo.

## Requisitos Não Funcionais

- RNF-01 — A API deve utilizar Node.js, TypeScript, Express e Helmet.
- RNF-02 — A interface web deve utilizar HTML, CSS e JavaScript puro, ser servida pelo Express e consumir a API por HTTP.
- RNF-03 — A aplicação deve persistir os dados no MariaDB por meio de `mysql2/promise`, com consultas parametrizadas. Os clientes devem ser carregados exclusivamente pela seed.
- RNF-04 — A API deve rejeitar dados inválidos e transições não permitidas, retornando uma mensagem explicativa e o código HTTP correspondente.
- RNF-05 — A gravação da encomenda ou da alteração de status, do evento e da notificação deve ocorrer em uma única transação. Em caso de falha, nenhuma dessas mudanças deve persistir.
