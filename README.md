# RotaFácil

Sistema web para gerenciamento de encomendas e despachos urbanos da RotaFácil. A aplicação permite cadastrar e consultar encomendas, calcular o frete e a previsão de entrega ou retirada, atualizar o status e acompanhar o histórico de eventos e notificações simuladas.

## Tecnologias Utilizadas

- **Backend** — Node.js, TypeScript, Express e Helmet
- **Persistência** — MariaDB e `mysql2/promise`
- **Frontend** — HTML, CSS e JavaScript puro, servidos pelo Express

## Como executar

Use Node.js 24 ou superior, npm e MariaDB com InnoDB. O projeto foi testado com Node.js 24 e MariaDB 11.8.9. O Express serve a API e a interface no mesmo processo.

### 1. Preparar o ambiente

Na raiz do projeto, instale as dependências. Copie o exemplo apenas se ainda não tiver um arquivo `.env`.

```bash
npm ci
cp -n .env.example .env
```

Defina `DB_USER` e `DB_PASS` para uma conta com acesso ao banco `rotafacil_db`. A variável de senha deve existir, mesmo quando vazia. Confira `DB_HOST`, `DB_PORT` e `PORT`. Mantenha `TZ=America/Sao_Paulo` para os prazos e as datas locais.

### 2. Inicializar uma base nova

Com o MariaDB em execução, substitua USUARIO por uma conta com permissão para criar o banco, tabelas e views. Execute os scripts em ordem, uma vez. Se a base já estiver preparada, pule esta etapa.

```bash
mariadb -u USUARIO -p < database/rotafacil.sql
mariadb -u USUARIO -p < database/rotafacil_seed.sql
```

A seed cria quatro clientes. Para incluir três encomendas de exemplo e seus históricos, execute também o comando abaixo antes do primeiro cadastro.

```bash
mariadb -u USUARIO -p < database/rotafacil_demo.sql
```

### 3. Iniciar a API e a Web

```bash
npm run build
npm start
```

Abra [http://localhost:3000](http://localhost:3000) ou ajuste a porta conforme o `.env`. Para desenvolvimento com recarga automática, use `npm run dev`. O endpoint [GET /api/health](http://localhost:3000/api/health) verifica a conexão com o banco.

## Roteiro rápido de teste

1. Clique em **Nova encomenda**. Selecione um cliente e a modalidade **Expressa**. Informe 2 kg e R$ 100,00. Preencha logradouro, número, bairro e cidade na origem e no destino. Ao cadastrar, confira o frete de R$ 41,00, o status pendente e a primeira notificação.
2. Clique em **Despachar**. A encomenda passa a **Em trânsito** e o cancelamento deixa de estar disponível.
3. Clique em **Confirmar entrega**, feche a janela e busque o código. Ao reabrir, confira os três eventos com suas notificações e a ausência de ações de transição.

## Testes automatizados

- `npm run check` verifica formatação, lint, tipos e testes locais, incluindo a API HTTP com repositórios em memória.
- `npm run test:integration` usa o MariaDB configurado no `.env`. Execute em uma base de teste com a seed e permissões de leitura, inserção, atualização e exclusão. O teste HTTP cria uma encomenda, executa dois despachos simultâneos e remove os dados criados ao final. O teste dos repositórios força um rollback. Os testes podem consumir IDs.

## Documentação

Consulte as [regras de negócio e os requisitos](docs/requisitos.md), a [integração com o banco](docs/persistencia.md) e as [decisões de projeto](DECISOES_PROJETO.md).

## Endpoints da API

Todas as rotas da API utilizam o prefixo `/api` e trafegam dados em JSON.

### Clientes

| Método | Rota             | Descrição                                                                       |
| ------ | ---------------- | ------------------------------------------------------------------------------- |
| `GET`  | `/api/customers` | Lista os clientes cadastrados (usado para seleção no formulário de encomendas). |

### Encomendas

| Método  | Rota                          | Descrição                                                                                                                                                                   |
| ------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST`  | `/api/shipments`              | Cadastra uma nova encomenda, gera o código, calcula o frete e a previsão conforme a modalidade, define o status inicial como `PENDING` e registra o evento e a notificação. |
| `GET`   | `/api/shipments`              | Lista as encomendas cadastradas com código, cliente, modalidade e status.                                                                                                   |
| `GET`   | `/api/shipments/:code`        | Retorna os dados completos de uma encomenda pelo código, incluindo cliente, endereços de origem e destino, frete, previsão e histórico de eventos e notificações em ordem.  |
| `PATCH` | `/api/shipments/:code/status` | Atualiza o status de uma encomenda pelo código conforme as transições permitidas para sua modalidade e registra o evento e a notificação correspondentes no histórico.      |

A listagem aceita os filtros opcionais `status` e `deliveryMode`, como em `GET /api/shipments?status=PENDING&deliveryMode=EXPRESS`. O frontend filtra a lista carregada e usa `allowedNextStatuses` para oferecer as transições de cada encomenda. Para atualizar o status, envie JSON como `{"status":"IN_TRANSIT"}`. Entradas inválidas retornam 400, recursos ausentes retornam 404 e transições proibidas retornam 409.
