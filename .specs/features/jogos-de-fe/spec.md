# Jogos de Fé Specification

## Problem Statement

Usuários do Meu Cofrin que fazem apostas periódicas em loterias (como Mega-Sena, Lotofácil, Quina, bolões ou rifas/outros jogos) não têm um espaço dedicado para organizar seus bilhetes, guardar as dezenas jogadas, registrar quanto gastaram e conferir facilmente quantos números acertaram e qual foi o retorno financeiro. A funcionalidade **Jogos de Fé** resolve essa dor espelhando a experiência já conhecida de **Meus Desejos** (listagem em cards com filtros e totalizadores + tela de detalhe com sub-itens e registro de conclusão), mantendo os valores isolados dos lançamentos financeiros mensais.

## Goals

- [ ] Permitir cadastrar, editar, filtrar e excluir concursos/apostas (com suporte a foto do comprovante e bolão) na rota `/jogos-de-fe`.
- [ ] Permitir gerenciar jogos/volantes dentro de cada aposta na rota `/jogos-de-fe/:id`, com entrada híbrida de dezenas (digitar/colar ou volante visual clicável) e validação por modalidade.
- [ ] Permitir registrar, editar e desfazer o resultado do concurso com destaque automático dos números acertados e contagem de acertos em cada volante.
- [ ] Exibir resumo financeiro reativo aos filtros (Total apostado, Total em prêmios e Saldo líquido), respeitando o modo de privacidade (`showValues`) e o tema claro/escuro (`.dark`).
- [ ] Garantir isolamento dos dados por usuário no Cloud Firestore (`users/{uid}/jogosDeFe`) e limpeza automática na exclusão da conta via `UserDataService`.

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
| ------- | ------ |
| Busca automática de resultados na API das Loterias Caixa | APIs públicas da Caixa possuem restrições de CORS e instabilidades frequentes; a conferência será manual assistida neste escopo. |
| Integração automática ou opcional com "Meus Lançamentos" (`contas`) | Decisão de produto manter "Jogos de Fé" independente de Lançamentos, seguindo o mesmo padrão de "Meus Desejos". |
| Botão "Repetir jogos / Teimosinha" (duplicar volantes para novo concurso) | Adiado para iteração futura para manter o MVP enxuto. |
| Gerador aleatório "Surpresinha" no cadastro de volantes | Adiado para iteração futura; foco inicial é registrar jogos já realizados. |
| Card ou atalho de "Jogos de Fé" no Dashboard principal | Acesso inicial dedicado pelo menu lateral, seguindo o padrão de "Meus Desejos". |
| Notificações push/e-mail sobre datas de sorteio | Não faz parte desta entrega. |

---

## Assumptions & Open Questions

Every ambiguity is resolved or recorded here - nothing is left silently unclear.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Estrutura principal | Card = Concurso/Aposta (`/jogos-de-fe`); tela de detalhe (`/jogos-de-fe/:id`) lista os jogos/volantes e a conferência de resultado. | Espelha a arquitetura de "Meus Desejos" (card pai + sub-itens + registro de conclusão) e acomoda múltiplos volantes no mesmo concurso. | y |
| Modalidades suportadas | 9 loterias Caixa pré-configuradas (`Mega-Sena`, `Lotofácil`, `Quina`, `Lotomania`, `Dupla Sena`, `Timemania`, `Dia de Sorte`, `+Milionária`, `Super Sete`) com regras oficiais de dezenas + modalidade `Outro` totalmente livre. | Cobre as loterias mais populares do Brasil com validação assistida sem impedir apostas customizadas (rifas, bolões esportivos, etc.). | y |
| Valor apostado e Bolão | Cada volante tem valor opcional (somado automaticamente no concurso). Se `isBolao` estiver ativo e `valorCota` for informado (> 0 ou >= 0), `valorCota` prevalece como custo efetivo do usuário no concurso e totalizadores. | Evita duplicidade de soma em bolões (onde o usuário paga apenas sua cota, não todos os jogos do bolão) e mantém semelhança com o agregado de links em "Meus Desejos". | y |
| Entrada de dezenas | Entrada híbrida: digitar/colar números separados por espaço, vírgula, ponto e vírgula ou hífen (convertidos em chips/bolinhas) OU clicar na grade visual de bolinhas. Modalidades com extras (`+Milionária`: Trevos 1–6; `Dia de Sorte`: Mês da Sorte; `Timemania`: Time do Coração) exibem campos extras opcionais. | Permite colar rapidamente dezenas do comprovante/app da Caixa ou marcar visualmente como num volante real. | y |
| Conferência de resultado | Manual assistida: usuário informa dezenas sorteadas (1º e 2º sorteio na Dupla Sena; extras quando aplicável) e valor ganho (`valorPremio >= 0`), data/hora e observação. Acertos são destacados em verde e contados automaticamente por volante. | Funciona offline/sem API externa e suporta 100% das modalidades incluindo `Outro`. | y |
| Critério de status `Premiado` vs `Não premiado` | Um concurso sem `resultado` tem status `Aguardando`. Com `resultado`, é `Premiado` quando `resultado.premiado === true` (marcado automaticamente se `valorPremio > 0`, ou manualmente em `Outro` para prêmios não monetários) e `Não premiado` caso contrário. | Cobre prêmios em dinheiro nas loterias e prêmios físicos (ex: rifa) na modalidade `Outro`. | y |
| Campos obrigatórios do concurso | Apenas `nome` (máx. 100 chars) e `modalidade` são obrigatórios; `numeroConcurso`, `dataSorteio`, `descricao` (máx. 400 chars), dados de bolão e imagem do comprovante (máx. 5MB) são opcionais. | Facilita o registro rápido e suporta apostas sem número de concurso (ex: `Outro`). | y |
| Edição após resultado conferido | Volantes podem ser adicionados, editados ou excluídos mesmo com resultado registrado; acertos e totais recalculam reativamente. | Consistente com "Meus Desejos" (onde links continuam editáveis após realização) e evita retrabalho ao corrigir um volante digitado errado. | y |
| Privacidade (`showValues`) | Valores monetários exibidos nos cards, tela de detalhe e resumo financeiro devem exibir `••••` quando `showValues` for `false` (lido de `localStorage.getItem('showValues') !== 'false'`). | Regra global do Meu Cofrin (`AGENTS.md`). | y |
| Armazenamento e ciclo de vida | Documentos em `users/{uid}/jogosDeFe` e comprovantes no Storage em `users/{uid}/jogos-de-fe/{timestamp}_{nome}`. `UserDataService.userSubcollections` inclui `jogosDeFe: []`. | Mantém isolamento automático via `firestore.rules` existente (`users/{userId}/{document=**}`) e exclusão completa na remoção da conta. | y |
| Navegação e ícone no menu | Item `Jogos de fé` no menu lateral logo abaixo de `Meus desejos`, rota `/jogos-de-fe`, ícone Material Symbols `confirmation_number` (com regeneração da fonte via `npm run icons`). | Posicionamento coeso com os módulos de planejamento/pessoais do app e compatível com o subsetter de ícones do repositório. | y |
| Limites de validação e erro | Imagem ≤ 5MB (`image/*`); observação de volante ≤ 150 chars; observação de resultado ≤ 400 chars; botões de envio desabilitados durante `isSaving()`. Falhas de Firestore/Storage mostram feedback amigável sem perder o formulário aberto. | Previne envios duplicados e falhas silenciosas, alinhado ao padrão do `DesejosComponent`. | y |

**Open questions:** none - all resolved or logged above (required before the spec is confirmed).

---

## Implicit-Requirement Dimensions Sweep

| Dimension | Resolution |
| --------- | ---------- |
| Input validation & bounds | Coberto por `JDF-02`, `JDF-04`, `JDF-05` e Edge Cases (limites de caracteres, regras por modalidade, valores ≥ 0, imagem ≤ 5MB). |
| Failure / partial-failure states | Coberto por Edge Cases (erro no Firestore/Storage mantém modal aberto com mensagem amigável; falha ao deletar imagem antiga não bloqueia exclusão do documento). |
| Idempotency / retry / duplicate handling | Coberto por `JDF-02` e `JDF-04` (botão desabilitado durante `isSaving()`, ID único por volante via `crypto.randomUUID()`, dezenas sem duplicatas nas modalidades não-posicionais). |
| Auth boundaries & rate limits | Coberto por `JDF-01` e `JDF-08` (`authGuard` nas rotas, Firestore isolado em `users/{uid}/jogosDeFe` protegido por `request.auth.uid == userId`; rate limits N/A por usar cliente Firebase direto). |
| Concurrency / ordering | Coberto por `JDF-01` e `JDF-06` (listagem ordenada por `criadoEm` desc; recálculo reativo e determinístico via `computed()`). |
| Data lifecycle / expiry | Coberto por `JDF-08` (exclusão remove comprovante no Storage; exclusão de conta via `UserDataService` limpa a subcoleção `jogosDeFe`). |
| Observability | N/A para instrumentação customizada — erros são registrados via `console.error` e capturados pela integração global existente do Sentry. |
| External-dependency failure | N/A para APIs externas de loteria (conferência manual); falhas de rede do Firebase tratadas na dimensão de Failure states. |
| State-transition integrity | Coberto por `JDF-06` e `JDF-07` (`Aguardando` ↔ `Premiado`/`Não premiado` via registrar/desfazer resultado com `deleteField()`; edição de volantes pós-conferência recalcula acertos sem corromper estado). |

---

## User Stories

### P1: Listagem, Cadastro e Filtros de Apostas (Concursos) ⭐ MVP

**User Story**: As a usuário autenticado do Meu Cofrin, I want cadastrar, editar, excluir e filtrar meus concursos/apostas em uma tela dedicada "Jogos de Fé" so that eu mantenha o histórico organizado das minhas apostas com foto opcional do comprovante e indicação de bolão.

**Why P1**: É a porta de entrada da funcionalidade e entrega o CRUD principal espelhado em "Meus Desejos".

**Acceptance Criteria**:

1. WHEN o usuário autenticado acessa `/jogos-de-fe` ou clica em "Jogos de fé" no menu lateral THEN the system SHALL carregar a listagem de apostas do usuário ordenadas por `criadoEm` decrescente, exibindo estado vazio orientativo quando não houver apostas cadastradas.
2. WHEN o usuário submete o modal de nova aposta com `nome` preenchido (1–100 caracteres) e `modalidade` selecionada (e opcionalmente `numeroConcurso`, `dataSorteio`, `descricao` até 400 caracteres, `isBolao` com `valorCota`/`minhasCotas`/`totalCotas` e imagem do comprovante até 5MB) THEN the system SHALL persistir o documento em `users/{uid}/jogosDeFe`, enviar a imagem ao Storage em `users/{uid}/jogos-de-fe/` quando fornecida, fechar o modal e atualizar a listagem.
3. WHEN o usuário edita uma aposta existente e salva as alterações THEN the system SHALL atualizar o documento no Firestore (substituindo a imagem anterior no Storage caso uma nova seja enviada) e refletir os novos dados na tela.
4. WHEN o usuário confirma a exclusão de uma aposta THEN the system SHALL remover o documento do Firestore e remover a imagem associada no Storage (se existir).
5. WHEN o usuário aplica filtros de busca textual (por nome, descrição ou número do concurso), status (`Todos`, `Aguardando`, `Premiados`, `Não premiados`) ou modalidade (`Todas` ou uma das 10 modalidades) THEN the system SHALL atualizar os cards exibidos, o contador de resultados e o botão "Limpar filtros" em tempo real.
6. The system SHALL exibir o item "Jogos de fé" no menu lateral principal e proteger `/jogos-de-fe` e `/jogos-de-fe/:id` com `authGuard`.

**Independent Test**: Acessar `/jogos-de-fe`, criar uma aposta de Mega-Sena (com e sem bolão/imagem), filtrar por texto/status/modalidade, editar e excluir a aposta verificando persistência no Firestore.

---

### P1: Detalhe da Aposta e Gestão de Jogos/Volantes ⭐ MVP

**User Story**: As a usuário autenticado, I want abrir os detalhes de uma aposta e cadastrar, editar ou remover os jogos/volantes (com dezenas e valor opcional) usando digitação rápida ou volante visual so that eu registre todos os números apostados naquele concurso com validação por modalidade.

**Why P1**: Sem os jogos/volantes e suas dezenas, não há como registrar os palpites nem conferir acertos.

**Acceptance Criteria**:

1. WHEN o usuário clica em um card da listagem ou acessa `/jogos-de-fe/:id` THEN the system SHALL exibir o cabeçalho do concurso (foto/ícone da modalidade, badges de modalidade/concurso/bolão/status/data, ações de editar/excluir/registrar resultado), os cartões de resumo financeiro do concurso e a lista de jogos/volantes cadastrados.
2. WHEN o usuário digita ou cola números separados por espaço, vírgula, ponto e vírgula ou hífen no campo de dezenas do modal de volante THEN the system SHALL converter automaticamente a entrada em dezenas selecionadas, sincronizando o volante visual clicável (e vice-versa ao clicar nas bolinhas do volante).
3. IF o usuário tentar salvar um volante de uma modalidade Caixa fora das regras de quantidade ou intervalo (ex.: Mega-Sena com menos de 6 ou mais de 20 dezenas, ou número fora de 1–60; `+Milionária` sem 2–6 trevos entre 1–6; `Super Sete` sem preencher todas as 7 colunas de 0–9) THEN the system SHALL bloquear o envio e exibir mensagem de validação indicando a regra da modalidade.
4. WHERE a modalidade selecionada é `Outro` THEN the system SHALL permitir salvar um volante com dezenas livres (qualquer número positivo) ou com descrição textual do palpite sem restrição de quantidade ou intervalo.
5. WHERE a modalidade possui campos extras (`+Milionária`: Trevos 1–6; `Dia de Sorte`: Mês da Sorte; `Timemania`: Time do Coração) THEN the system SHALL exibir o campo complementar correspondente no modal de volante e renderizá-lo no card do jogo salvo.
6. WHEN o usuário adiciona, edita ou remove um volante com valor informado THEN the system SHALL recalcular `valorTotalVolantes` no documento da aposta e atualizar o custo efetivo exibido (`valorCota` quando `isBolao` com cota informada; caso contrário `valorTotalVolantes`).

**Independent Test**: Abrir `/jogos-de-fe/:id` de uma Mega-Sena, colar `"04 12 23 35 48 59"` e ver as bolinhas marcadas, adicionar um segundo volante clicando no volante visual, testar erro ao tentar salvar 5 dezenas, editar e remover um volante verificando atualização do valor total.

---

### P1: Conferência de Resultado e Destaque de Acertos ⭐ MVP

**User Story**: As a usuário autenticado, I want registrar o resultado sorteado de um concurso e eventual prêmio recebido so that o sistema destaque automaticamente as dezenas acertadas em cada volante e atualize o status da aposta para Premiado ou Não premiado.

**Why P1**: Fechar o ciclo da aposta (conferir acertos e registrar prêmio) é o núcleo de valor de "Jogos de Fé".

**Acceptance Criteria**:

1. WHEN o usuário clica em "Registrar resultado" na tela de detalhe e salva as dezenas sorteadas (1º e 2º sorteios na `Dupla Sena`; extras aplicáveis em `+Milionária`, `Dia de Sorte` e `Timemania`), o valor do prêmio recebido (`>= 0`), a data/hora da conferência e observação opcional THEN the system SHALL persistir o objeto `resultado` no documento da aposta e exibir o card destacado de resultado conferido.
2. WHILE uma aposta possui `resultado` registrado THEN the system SHALL destacar visualmente em verde cada dezena acertada (e extra acertado, quando houver) em todos os volantes listados e exibir o contador de acertos por volante (separado por 1º e 2º sorteio na `Dupla Sena`).
3. WHEN o `resultado` é salvo com `valorPremio > 0` (ou `premiado = true` na modalidade `Outro`) THEN the system SHALL classificar a aposta com status `Premiado`; WHEN salvo com `valorPremio === 0` e não premiado THEN the system SHALL classificar com status `Não premiado`.
4. WHEN o usuário clica em "Editar" no card de resultado e salva alterações THEN the system SHALL atualizar o `resultado` no Firestore e recalcular acertos e status imediatamente.
5. WHEN o usuário confirma "Desfazer" no card de resultado THEN the system SHALL remover o campo `resultado` via `deleteField()` no Firestore, retornar o status da aposta para `Aguardando` e remover os destaques de acerto dos volantes.
6. WHILE uma aposta possui `resultado` registrado, WHEN o usuário adiciona, edita ou remove um volante THEN the system SHALL recalcular imediatamente os acertos exibidos e o total apostado sem exigir desfazer o resultado.

**Independent Test**: Registrar resultado de um concurso com 2 volantes, verificar bolinhas verdes e contagem de acertos correta, testar transição `Aguardando` → `Premiado` → editar para `Não premiado` → `Desfazer` → `Aguardando`.

---

### P1: Resumo Financeiro, Privacidade, Responsividade e Ciclo de Vida ⭐ MVP

**User Story**: As a usuário do Meu Cofrin, I want acompanhar o resumo financeiro das minhas apostas (total apostado, total em prêmios e saldo líquido) com suporte a privacidade (`showValues`), tema escuro e exclusão limpa da conta so that a funcionalidade tenha a mesma qualidade do restante do app.

**Why P1**: Garante consistência com os padrões arquiteturais e de UX obrigatórios do Meu Cofrin.

**Acceptance Criteria**:

1. WHEN existem apostas visíveis após a aplicação dos filtros na listagem `/jogos-de-fe` THEN the system SHALL exibir o card "Resumo dos seus jogos" com três métricas reativas aos filtros: **Total apostado**, **Total em prêmios** e **Saldo líquido** (`totalPremios - totalApostado`), formatados em `pt-BR` (`R$ 1.234,56`).
2. WHILE o sinal `showValues` for `false` THEN the system SHALL mascarar todos os valores monetários exibidos na listagem, no resumo financeiro e na tela de detalhe como `••••`.
3. WHEN o usuário visualiza `/jogos-de-fe` e `/jogos-de-fe/:id` em viewport mobile (375px) ou desktop (1280px), no tema claro ou escuro (`.dark`) THEN the system SHALL renderizar sem overflow horizontal indesejado e com contraste legível em todos os componentes e modais.
4. WHEN o usuário exclui sua conta pelo perfil (`UserDataService.deleteUserFirestoreData`) THEN the system SHALL incluir a subcoleção `jogosDeFe` na rotina de exclusão, removendo todos os documentos do usuário (além dos arquivos no Storage sob `users/{uid}`).

**Independent Test**: Alternar `showValues` no `localStorage`, verificar máscara `••••`, testar filtros alterando o resumo financeiro, validar Dark Mode e mobile/desktop no navegador, e rodar testes unitários do `UserDataService`.

---

## Edge Cases

- IF o usuário selecionar uma imagem maior que 5MB ou tipo não-imagem THEN the system SHALL rejeitar o arquivo e exibir a mensagem `"A imagem deve ter no máximo 5MB."` (ou erro de formato inválido) sem enviar ao Storage.
- IF o usuário acessar `/jogos-de-fe/:id` com um ID inexistente ou pertencente a outro usuário THEN the system SHALL exibir o estado de erro `"Aposta não encontrada."` com link para retornar à listagem `/jogos-de-fe`.
- IF ocorrer erro de rede ou permissão no Firestore/Storage durante o salvamento THEN the system SHALL exibir mensagem de erro amigável em pt-BR, restaurar `isSaving` para `false` e manter o modal aberto sem perder os dados preenchidos.
- IF a exclusão de uma imagem no Storage falhar (ex.: arquivo já removido) THEN the system SHALL registrar aviso no console e prosseguir normalmente com a exclusão/atualização do documento no Firestore.
- IF o usuário digitar dezenas repetidas no campo de texto (ex.: `"05 05 12"`) em uma modalidade sem repetição THEN the system SHALL deduplicar automaticamente mantendo uma única ocorrência de cada dezena válida.
- WHEN uma aposta `isBolao` é salva sem `valorCota` informado THEN the system SHALL usar `valorTotalVolantes` como custo efetivo (ou `R$ 0,00` se não houver volantes com valor).
- WHEN o usuário altera a modalidade de uma aposta que já possui volantes cadastrados THEN the system SHALL preservar os volantes existentes sem crashar a renderização (reavaliando os acertos normalmente caso haja resultado).

---

## Requirement Traceability

Each requirement gets a unique ID for tracking across design, tasks, and validation.

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| JDF-01 | P1: Listagem, Cadastro e Filtros de Apostas (Concursos) | Execute | Implementing |
| JDF-02 | P1: CRUD de Apostas, Bolão e Upload de Comprovante | Execute | Implementing |
| JDF-03 | P1: Tela de Detalhe da Aposta (`/jogos-de-fe/:id`) | Execute | Implementing |
| JDF-04 | P1: Gestão de Volantes com Entrada Híbrida e Validação por Modalidade | Execute | Implementing |
| JDF-05 | P1: Campos Extras de Modalidades Caixa e Modalidade `Outro` Livre | Execute | Implementing |
| JDF-06 | P1: Conferência Manual Assistida, Destaque de Acertos e Status | Execute | Implementing |
| JDF-07 | P1: Resumo Financeiro Reativo e Máscara de Privacidade (`showValues`) | Execute | Implementing |
| JDF-08 | P1: Isolamento Firestore/Storage, Menu Lateral e Limpeza no `UserDataService` | Execute | Implementing |

**Coverage:** 8 total, 8 mapped to tasks, 0 unmapped

---

## Success Criteria

How we know the feature is successful:

- [ ] Usuário consegue criar uma aposta, adicionar volantes (digitando/colando ou clicando no volante visual), registrar o resultado e ver os acertos destacados em verde em menos de 2 minutos.
- [ ] Todas as 9 modalidades da Caixa + `Outro` validam dezenas e conferem acertos corretamente (incluindo 2 sorteios da Dupla Sena, Trevos da +Milionária, Mês da Sorte, Time do Coração e colunas do Super Sete).
- [ ] Resumo financeiro (Total apostado, Total em prêmios e Saldo líquido) reflete exatamente os filtros ativos e respeita `showValues` (`••••`).
- [ ] Zero erros no console do navegador, layout responsivo (mobile e desktop) e Dark Mode íntegros, validados via Playwright MCP.
- [ ] `npm run build`, `npm test` e `node scripts/material-symbols.mjs --check` passam com zero erros.
