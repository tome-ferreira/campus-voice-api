# Plano: tempo real na CampusVoice API

Funcionalidades a implementar:

1. **Notificações na app** (por socket): o utilizador recebe notificações enquanto tem a app aberta.
2. **Votos em tempo real** na página de uma votação, quer o utilizador já tenha votado quer não.
3. **Comentários em tempo real** na página de comentários de uma sugestão: aparecem os novos e desaparecem os apagados.

## Estrutura

Uma pasta `realtime/` na raiz, com **um ficheiro por módulo** e sem subpastas. Segue o padrão do resto do repo (`routes/`, `utils/`, `middleware/`), que está organizado por camada com um ficheiro por assunto. Cada módulo deve ter umas 30 a 60 linhas, por isso uma subpasta por módulo seria estrutura a mais.

```
realtime/
  index.js          cria o servidor de sockets, autentica o token no handshake (reutiliza a lógica de middleware/auth.js), guarda a instância io
  votacoes.js       sala "poll:<id>", emitirVotacao(pollId)
  comentarios.js    sala "suggestion:<id>:comments", emitirConversa(suggestionId)
  notificacoes.js   sala "user:<id>", notificar(userId, ...)
```

Se algum módulo crescer muito, passa a pasta nessa altura.

## Notificações na app

As notificações são entregues por socket, só a quem tem a app aberta (não usamos Web Push nem service worker).

- Cada socket autenticado entra automaticamente na sala `user:<id>` ao ligar-se.
- `realtime/notificacoes.js` exporta `notificar(userId, notificacao)`, que emite para essa sala.
- Como tudo o resto, o texto da notificação vem formatado da API (PT-PT, com o valor cru ao lado do label quando for útil, por exemplo `createdAt` + `createdAtLabel`). A app só mostra.
- A decidir em equipa: se as notificações também ficam guardadas (modelo em `data/models.js` e um `GET` para as não lidas), ou se são só efémeras.

## Decisões que o código atual obriga a tomar

### As respostas dependem de quem está a ver

`formatarVotacao` e `formatarConversa` calculam `userVote` e as flags `can*`, e escondem os resultados de uma votação a quem ainda não votou. Por isso **não se pode fazer broadcast de um único payload para a sala inteira**. Há duas opções:

- **(a) Formatar por socket:** percorrer os sockets da sala e emitir `formatarVotacao(votacao, socket.user, dados)` a cada um. Respeita a regra "a API é dona da lógica", e quem não votou continua sem ver os resultados.
- **(b) Emitir só um sinal** (`poll:updated`) e o cliente volta a fazer o GET. É mais simples, mas faz mais pedidos.

**Proposta: (a).** A (b) também é segura, porque o sinal não revela nada.

### Voto secreto

Nenhum evento leva quem votou em quê. Nem um `userId` "para o cliente ignorar o próprio voto".

### Onde emitir

Nas rotas, logo depois da escrita na BD, chamando as funções de `realtime/`. Por exemplo, `emitirConversa(sugestao.id)` no fim do `POST /suggestions/:id/comments`.

| Módulo | Rotas que emitem |
|---|---|
| Votações | `POST /polls/:id/vote`, `POST /polls/:id/close`, `POST /polls/:id/reopen` (o fecho e a reabertura também mudam a página) |
| Comentários | `POST /suggestions/:id/comments`, `DELETE /comments/:id` |
| Comentários (indireto) | `DELETE /suggestions/:id` (a sugestão desaparece) e `POST /suggestions/:id/apply` (deixa de aceitar comentários) |

Atenção à cascata de `apagarComentarios`: ao apagar um comentário, as respostas também desaparecem. Por isso emite-se a **conversa inteira** (o mesmo que as rotas de escrita já devolvem) e não um delta.

### Evitar dependências circulares

`realtime/index.js` exporta `iniciarRealtime(servidor)` e `obterIo()`. Os outros módulos de `realtime/` usam `obterIo()`, e as rotas importam só os módulos (`votacoes.js`, `comentarios.js`, `notificacoes.js`), nunca o `index.js` diretamente.

### `server.js`

- `app.listen(...)` passa a ser `http.createServer(app)` seguido de `iniciarRealtime(servidor)` e `servidor.listen(PORT, ...)`.
- O CORS do socket usa o mesmo `CORS_ORIGIN` que o Express.

## Outras notas

- **Nova dependência:** `socket.io` (ou `ws`, se quisermos algo mínimo). É uma necessidade real, mas é preciso atualizar a lista de dependências no `CLAUDE.md`. Esse ficheiro também está desatualizado noutros pontos: ainda diz "dados em memória" e não menciona o `mongoose`.
- **Testes:** o Newman não testa WebSockets, por isso a coleção Postman continua a cobrir só o REST.
- **Documentação:** acrescentar à `API.md` uma secção "Tempo real" com cada evento (nome, sala, quem o recebe, payload).
