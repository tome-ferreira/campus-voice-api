# CampusVoice API

API em Node.js e Express responsável pela lógica de negócio da aplicação **CampusVoice**. A API gere sugestões, comentários, votações, utilizadores, notificações e comunicação em tempo real.

A documentação completa dos endpoints está em [API.md](API.md).

## Funcionalidades

- Autenticação por token Bearer
- Registo de conta
- Confirmação de email
- Recuperação de password
- Sugestões
- Votações nas sugestões, com votos positivos e negativos
- Comentários organizados em árvore
- Votações com opções, datas de abertura e fecho
- Administração de utilizadores e papéis
- Notificações persistentes
- Atualizações em tempo real com Socket.IO
- Dados devolvidos em JSON com nomes de campos padronizados e mensagens em português de Portugal
- Dados iniciais usados em ambiente de desenvolvimento

## Tecnologias

- Node.js
- Express 5
- MongoDB e Mongoose
- Socket.IO
- Nodemailer
- bcrypt
- CORS
- dotenv
- Newman/Postman

## Requisitos

- Node.js
- npm
- MongoDB local ou uma instância MongoDB acessível por ligação
- Conta de email SMTP, caso pretendas enviar emails

## Instalação

Na pasta da API:

```bash
npm install
```

Cria o ficheiro de configuração a partir do exemplo:

```bash
cp .env.example .env
```

## Configuração

As principais variáveis disponíveis em [.env.example](.env.example) são:

```env
PORT=3001
CORS_ORIGIN=http://localhost:3000
IS_PROD=false
MONGODB_URI_STAGING=mongodb://127.0.0.1:27017/campus-voice
MONGODB_URI_PROD=

SMTP_DISABLED=false
EMAIL_CONFIRMATION_DISABLED=false
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=email@gmail.com
SMTP_PASS="password"
MAIL_FROM=CampusVoice <email@gmail.com>
```

### Variáveis

| Variável | Descrição |
|---|---|
| `PORT` | Porta da API. Valor predefinido: `3001` |
| `CORS_ORIGIN` | Origem permitida da aplicação. Valor predefinido: `http://localhost:3000` |
| `IS_PROD` | Usa `true` para ligar à base de dados de produção; com `false` (ou vazio) usa a de staging |
| `MONGODB_URI_STAGING` | Ligação à base de dados MongoDB de staging |
| `MONGODB_URI_PROD` | Ligação à base de dados MongoDB de produção |
| `SMTP_DISABLED` | Usa `true` para não enviar emails; os códigos são escritos no log da API |
| `EMAIL_CONFIRMATION_DISABLED` | Usa `true` num servidor que não envia emails: as contas ficam confirmadas ao criar, o login não exige confirmação e a recuperação de password fica indisponível. A app sabe-o por `GET /auth/options` |
| `SMTP_HOST` | Servidor SMTP |
| `SMTP_PORT` | Porta SMTP |
| `SMTP_SECURE` | Usa `true` para SMTP seguro |
| `SMTP_USER` | Utilizador SMTP |
| `SMTP_PASS` | Password ou palavra-passe de aplicação SMTP |
| `MAIL_FROM` | Remetente apresentado nos emails |

Com Gmail, usa uma palavra-passe de aplicação em `SMTP_PASS`.

## Arranque

Modo normal:

```bash
npm start
```

Modo de desenvolvimento, com reinício automático:

```bash
npm run dev
```

A API fica disponível em `http://localhost:3001`.

Na primeira execução com uma base de dados vazia, os dados de demonstração podem ser inseridos quando a coleção `users` está vazia. Quando a base já contém utilizadores, como a conta administrativa atual, o seed não é repetido. Os dados permanecem na MongoDB após reiniciar a API.

## Conta administrativa

A conta administrativa é protegida e não deve ter credenciais públicas. Num ambiente novo, define a conta de administração diretamente na MongoDB ou altera a configuração privada antes de executar o seed.

Os utilizadores normais podem ser criados através do registo ou podem já existir na base de dados.

Não guardes passwords de produção no repositório. Usa credenciais secretas e diferentes em cada ambiente.

## Autenticação

O login é feito em `POST /auth/login`, com o email e a password da conta criada no teu ambiente:

A resposta inclui um `token`. Nas rotas protegidas, envia-o no cabeçalho:

```http
Authorization: Bearer <token>
```

Os tokens são armazenados na coleção `sessions` e terminam no logout, quando o utilizador é apagado ou ao repor os dados de desenvolvimento.

## Endpoints

| Área | Exemplos |
|---|---|
| Autenticação por token | `/auth/login`, `/auth/logout` |
| Opções de autenticação | `/auth/options` |
| Registo | `/auth/register` |
| Confirmação de email | `/auth/confirm-email`, `/auth/resend-code` |
| Recuperação de password | `/auth/forgot-password`, `/auth/verify-reset-code`, `/auth/reset-password` |
| Perfil | `/me`, `/me/suggestions`, `/me/password` |
| Sugestões | `/suggestions` |
| Votações nas sugestões | `/suggestions/:id/vote` |
| Comentários | `/suggestions/:id/comments`, `/comments/:id` |
| Votações | `/polls`, `/polls/:id/vote`, `/polls/:id/close` |
| Notificações | `/notifications`, `/notifications/unread-count` |
| Utilizadores | `/users`, `/users/:id/role` |
| Testes | `POST /dev/reset` |

A rota `POST /dev/reset` repõe os dados do seed em ambiente de desenvolvimento e só está disponível fora de `NODE_ENV=production`.

Consulta [API.md](API.md) para os métodos, bodies, respostas, erros e regras de negócio de cada endpoint.

## Tempo real

Liga o Socket.IO com o token normal:

```javascript
io("http://localhost:3001", {
  auth: {
    token
  }
});
```

Salas disponíveis:

| Sala | Como entrar |
|---|---|
| Comentários | `socket.emit("entrar", "suggestion:<id>:comments")` |
| Votação | `socket.emit("entrar", "poll:<id>")` |
| Notificações do utilizador | Entrada automática em `user:<id>` |

Eventos principais:

- `comments:updated`
- `comments:removed`
- `poll:updated`
- `notification:new`
- `notifications:read`

Os formatos enviados estão descritos em [API.md](API.md).

## Publicação no Render

A API está publicada num **Web Service gratuito** do Render, com a base de dados no MongoDB Atlas.

| Campo | Valor |
|---|---|
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |

Variáveis de ambiente no Render:

| Variável | Valor |
|---|---|
| `NODE_ENV` | `production` (desliga o `POST /dev/reset`) |
| `NODE_VERSION` | `22` |
| `IS_PROD` | `true` |
| `MONGODB_URI_PROD` | ligação ao MongoDB Atlas (em *Network Access* tem de estar permitido `0.0.0.0/0`) |
| `CORS_ORIGIN` | URL exato da app, sem `/` no fim |
| `SMTP_DISABLED` | `true` |
| `EMAIL_CONFIRMATION_DISABLED` | `true` |

`PORT` não é definida: o Render atribui-a. A API usa `trust proxy` para os limites de pedidos contarem o IP real de cada cliente.

### Limitação: sem envio de emails

O plano gratuito do Render bloqueia as ligações às portas SMTP (25, 465 e 587), por isso a API publicada **não envia emails**. Por esse motivo usa `SMTP_DISABLED=true` (não tenta enviar) e `EMAIL_CONFIRMATION_DISABLED=true` (não depende de emails).

Consequências:

- **Login**: funciona normalmente, sem exigir confirmação de email (também para contas criadas antes por confirmar).
- **Registo**: a conta é criada já confirmada (`201 { message: "Conta criada. Já podes iniciar sessão.", requiresEmailConfirmation: false }`) e pode iniciar sessão logo.
- **Confirmação de email e reenvio do código**: respondem `409`.
- **Recuperação de password**: `forgot-password`, `verify-reset-code` e `reset-password` respondem `501`. Uma password esquecida só pode ser reposta diretamente na base de dados.
- A app lê `GET /auth/options` (`requiresEmailConfirmation`, `canRecoverPassword`) para não mostrar as páginas de código nem o link de recuperação.

Só com `SMTP_DISABLED=true` (sem `EMAIL_CONFIRMATION_DISABLED`) as contas novas ficariam por confirmar e o código só apareceria no log do Render (*Logs*, linha `[SMTP desligado] Código de confirmação para <email>: <código>`).

Não se deve usar `SMTP_DISABLED=false` no plano gratuito: a ligação ao SMTP fica pendurada até expirar, o registo demora cerca de 2 minutos a responder e a recuperação de password responde `500`.

Para voltar a enviar emails há duas soluções: passar o serviço para um plano pago do Render (as portas 465 e 587 ficam disponíveis e basta configurar as variáveis `SMTP_*`) ou enviar os emails pela API HTTP de um fornecedor (por exemplo Brevo), que usa a porta 443.

## Testes

Os testes usam **Newman**, uma ferramenta de linha de comandos que executa automaticamente uma coleção criada no Postman.

Antes de executar os testes:

1. Configura a MongoDB de staging em `MONGODB_URI_STAGING` (com `IS_PROD=false`).
2. Usa `SMTP_DISABLED=true` no `.env`.
3. Arranca a API.

Depois executa:

```bash
npm test
```

O teste chama `POST /dev/reset` e repõe os dados e os limites de pedidos. A coleção pode ser repetida.

A coleção e o environment estão em [postman/](postman/).

## Dados de demonstração

Para inserir notificações de demonstração numa base de dados já existente, sem apagar dados:

```bash
npm run seed:notificacoes
```

A operação só atua se a coleção `notifications` estiver vazia e apenas para utilizadores que existam na base de dados.

## Estrutura

```text
server.js           Aplicação Express, servidor HTTP, Socket.IO e arranque
data/               Ligação MongoDB, modelos, seed e acesso aos dados
middleware/         Autenticação, autorização admin e limites de pedidos
routes/             Rotas da API
realtime/           Eventos e salas do Socket.IO
utils/              Formatação, cálculos, validação, email e notificações
postman/            Coleção e environment dos testes Newman
API.md              Documentação detalhada dos endpoints
README.md           Instruções do projeto
```

## Códigos HTTP

Cada resposta da API inclui um código HTTP que indica o resultado do pedido:

- `200` — pedido concluído com sucesso.
- `201` — recurso criado com sucesso.
- `204` — pedido concluído sem conteúdo na resposta.
- `400` — dados enviados inválidos ou incompletos.
- `401` — autenticação em falta ou inválida.
- `403` — utilizador sem permissão para a ação.
- `404` — rota ou recurso não encontrado.
- `409` — conflito com o estado atual do recurso.
- `429` — demasiados pedidos num curto período.
- `501` — funcionalidade ainda não disponível.

## Resposta de erros

Os erros são devolvidos em português:

```json
{
  "message": "Verifica os campos assinalados.",
  "errors": {
    "title": "Indica um título."
  }
}
```

Os erros incluem uma mensagem em português. Nos erros de validação, `errors` identifica os campos a corrigir.
