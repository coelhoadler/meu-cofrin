# Jogos de Fé Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, adequacy review, Verifier, discrimination sensor).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/jogos-de-fe/design.md`
**Status**: Done

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec - confirm before Execute. Guidelines found: `AGENTS.md`, `package.json`.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Model / Config (`core/models`) | none | Build gate only (tipos e configurações estáticas verificados via TypeScript + testes de utils) | `src/app/core/models/*.model.ts` | `npm run build` |
| Domain Utils (`core/utils`) | unit | Todas as 10 modalidades (parsing, validação, conferência de acertos, bolão/custo efetivo, status, resumo financeiro) + todos os edge cases da spec | `src/app/core/utils/*.spec.ts` | `npx ng test --watch=false` |
| Service (`core/services`) | unit | Autenticação obrigatória, CRUD, cálculo de `valorTotalVolantes`, registrar/desfazer resultado, limpeza de subcoleção em `UserDataService`, tratamento de erros | `src/app/core/services/*.spec.ts` | `npx ng test --watch=false` |
| Standalone Components (`features/jogos-de-fe`) | unit | Renderização, filtros (texto/4 status/modalidades), resumo financeiro, privacidade `showValues`, entrada híbrida no picker, conferência/edição/desfazer resultado, estados de erro | `src/app/features/jogos-de-fe/**/*.spec.ts` | `npx ng test --watch=false` |
| Routing (`app.routes.ts`) | none | Build gate + verificação no navegador | `src/app/app.routes.ts` | `npm run build` |
| Layout / Visual / UX (Frontend) | unit + Playwright MCP | `main-layout.component.spec.ts` + validação ativa no navegador (rotas, fluxos, console limpo, mobile/desktop, Dark Mode, `showValues`) conforme `AGENTS.md` | `src/app/core/layout/*.spec.ts` | `npx ng test --watch=false && npm run build` |

## Gate Check Commands

> Generated from codebase - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | After tasks with unit tests only | `npx ng test --watch=false` |
| Full | After tasks modifying core integration or full UI flows | `npx ng test --watch=false` |
| Build | After phase completion, model/route-only tasks, or final verification | `npm run build && npx ng test --watch=false` |

---

## Execution Plan

Phases are ordered and run sequentially - each phase completes before the next begins, and tasks within a phase execute in order.

### Phase 1: Foundation (Model, Domain Rules & Service)

```
T1 → T2 → T3
```

### Phase 2: UI Components

```
T4 → T6
T5
```

### Phase 3: Integration & Verification

```
T7 → T9
T8 → T9
```

---

## Task Breakdown

### Phase 1: Foundation

#### T1: Criar modelo de dados e catálogo das 10 modalidades

**What**: Criar interfaces (`JogoFeAposta`, `JogoFeVolante`, `JogoFeResultado`, `JogoFeStatus`, `ResultadoConferenciaVolante`, `ModalidadeConfig`) e constantes das 9 loterias da Caixa + `Outro` com regras, ícones, cores e `MESES_DA_SORTE`.
**Where**: `src/app/core/models/jogo-fe.model.ts`
**Depends on**: None
**Reuses**: `src/app/core/models/desejo.model.ts`
**Requirement**: JDF-01, JDF-05

**Tools**:

- MCP: NONE
- Skill: `angular-developer`

**Done when**:

- [x] Todas as 10 modalidades (`Mega-Sena`, `Lotofácil`, `Quina`, `Lotomania`, `Dupla Sena`, `Timemania`, `Dia de Sorte`, `+Milionária`, `Super Sete`, `Outro`) definidas em `JOGO_FE_MODALIDADES` e `MODALIDADE_CONFIGS`
- [x] Interfaces completas para aposta, bolão, volante, resultado e conferência exportadas
- [x] Gate check passes: `npm run build`

**Tests**: none
**Gate**: build

---

#### T2: Implementar utilitários de domínio (parser, validação, conferência e resumo) + testes unitários

**What**: Implementar funções puras em `jogos-de-fe.utils.ts` (parsing híbrido de texto, Super Sete 7 colunas, validação de volante e resultado por modalidade, conferência de acertos incluindo 2º sorteio da Dupla Sena e extras, custo efetivo/bolão, status e resumo financeiro) e sua suíte de testes unitários co-localizada (`jogos-de-fe.utils.spec.ts`).
**Where**: `src/app/core/utils/jogos-de-fe.utils.ts`
**Depends on**: T1
**Reuses**: `src/app/core/models/jogo-fe.model.ts`
**Requirement**: JDF-04, JDF-05, JDF-06, JDF-07

**Tools**:

- MCP: NONE
- Skill: `angular-developer`

**Done when**:

- [x] Parsing suporta separadores espaço, vírgula, ponto e vírgula e hífen com deduplicação automática
- [x] Validação cobre todas as 9 modalidades Caixa (quantidade, intervalo, trevos, 7 colunas Super Sete) e `Outro` livre
- [x] Conferência calcula acertos corretamente (incluindo Dupla Sena 1º/2º sorteio, `+Milionária` trevos, `Dia de Sorte` mês, `Timemania` time, `Super Sete` posicional)
- [x] Custo efetivo prioriza `valorCota` quando `isBolao` com cota informada e faz fallback para `valorTotalVolantes`
- [x] Testes unitários cobrindo todas as modalidades e edge cases passam (`npx ng test --watch=false`)
- [x] Test count: ≥ 20 testes unitários em `jogos-de-fe.utils.spec.ts` (24 passed)

**Tests**: unit
**Gate**: quick

---

#### T3: Implementar `JogoFeService` (Firestore + Storage) + testes unitários

**What**: Criar `JogoFeService` com CRUD de apostas em `users/{uid}/jogosDeFe`, upload/exclusão de comprovante em `users/{uid}/jogos-de-fe/`, CRUD de volantes recalculando `valorTotalVolantes` e registrar/desfazer resultado com `deleteField()`, junto com `jogo-fe.service.spec.ts`.
**Where**: `src/app/core/services/jogo-fe.service.ts`
**Depends on**: T2
**Reuses**: `src/app/core/services/desejo.service.ts`
**Requirement**: JDF-02, JDF-04, JDF-06, JDF-08

**Tools**:

- MCP: NONE
- Skill: `firebase-firestore`, `angular-developer`

**Done when**:

- [x] Todas as operações verificam usuário autenticado via `AuthService.getCurrentUserAsync()`
- [x] `getApostas` consulta `users/{uid}/jogosDeFe` ordenado por `criadoEm` desc
- [x] `addVolante`/`updateVolante`/`removeVolante` geram IDs únicos (`crypto.randomUUID()`) e atualizam `valorTotalVolantes`
- [x] `registrarResultado` e `desfazerResultado` persistem/removem `resultado` com `serverTimestamp()` e `deleteField()`
- [x] Falha ao deletar imagem no Storage loga aviso sem interromper exclusão do documento
- [x] Gate check passes: `npx ng test --watch=false`
- [x] Test count: ≥ 10 testes unitários em `jogo-fe.service.spec.ts` (11 passed)

**Tests**: unit
**Gate**: quick

---

### Phase 2: UI Components

#### T4: Criar `VolantePickerComponent` (entrada híbrida + volante visual) + testes unitários

**What**: Criar componente standalone reutilizável `VolantePickerComponent` (`.ts`, `.html`, `.spec.ts`) com campo de digitação/colar sincronizado com grade visual clicável de bolinhas, grade de 7 colunas para `Super Sete`, campos extras opcionais (`Trevos`, `Mês da Sorte`, `Time do Coração`) e entrada livre para `Outro`, suportando modos `'volante'` e `'sorteio'`.
**Where**: `src/app/features/jogos-de-fe/components/volante-picker/volante-picker.component.ts`
**Depends on**: T2
**Reuses**: `src/app/core/utils/jogos-de-fe.utils.ts`
**Requirement**: JDF-04, JDF-05

**Tools**:

- MCP: NONE
- Skill: `angular-developer`

**Done when**:

- [x] Digitar/colar números seleciona automaticamente as bolinhas na grade visual e clicar na grade sincroniza os chips/seleção
- [x] Renderiza corretamente grade padrão (01–60 etc.), grade 7 colunas (`Super Sete`), Trevos (`+Milionária`), seletor de Mês (`Dia de Sorte`), input Time do Coração (`Timemania`) e modo livre (`Outro`)
- [x] Responsivo e compatível com Dark Mode (`.dark`)
- [x] Gate check passes: `npx ng test --watch=false`
- [x] Test count: ≥ 8 testes unitários em `volante-picker.component.spec.ts` (8 passed)

**Tests**: unit
**Gate**: quick

---

#### T5: Criar `JogosDeFeComponent` (listagem, filtros, resumo e modal de aposta) + testes unitários

**What**: Criar `JogosDeFeComponent` (`.ts`, `.html`, `.spec.ts`) espelhado em `DesejosComponent` com busca textual, 4 filtros de status (`Todos`, `Aguardando`, `Premiados`, `Não premiados`), filtro por 10 modalidades, cards com imagem/visual da modalidade e badges de bolão/status/acertos, resumo financeiro reativo (Total apostado, Total em prêmios, Saldo líquido) respeitando `showValues` (`••••`), e modal criar/editar aposta com bolão e upload de comprovante (≤ 5MB).
**Where**: `src/app/features/jogos-de-fe/jogos-de-fe.component.ts`
**Depends on**: T3
**Reuses**: `src/app/features/desejos/desejos.component.ts`
**Requirement**: JDF-01, JDF-02, JDF-07

**Tools**:

- MCP: NONE
- Skill: `angular-developer`

**Done when**:

- [x] Listagem exibe estados de loading, vazio inicial, vazio de filtros e grid responsivo 1–4 colunas
- [x] Filtros de busca (nome, descrição, nº concurso), status (4 opções com contadores) e modalidade funcionam combinados e com botão "Limpar filtros"
- [x] Modal valida nome/modalidade obrigatórios, toggle de bolão (valor da cota + cotas opcionais) e imagem ≤ 5MB (`image/*`)
- [x] Resumo financeiro reage aos filtros e mascara todos os valores como `••••` quando `showValues() === false`
- [x] Gate check passes: `npx ng test --watch=false`
- [x] Test count: ≥ 10 testes unitários em `jogos-de-fe.component.spec.ts` (10 passed)

**Tests**: unit
**Gate**: quick

---

#### T6: Criar `JogoFeDetalheComponent` (volantes, conferência e destaque de acertos) + testes unitários

**What**: Criar `JogoFeDetalheComponent` (`.ts`, `.html`, `.spec.ts`) espelhado em `DesejoDetalheComponent` com cabeçalho do concurso, métricas financeiras com `showValues`, card de resultado conferido (editar/desfazer), lista de volantes com bolinhas verdes nos acertos e contagem por jogo (incluindo 1º/2º sorteio na Dupla Sena e extras), modal de volante e modal de resultado usando `VolantePickerComponent`, além do modal de editar concurso.
**Where**: `src/app/features/jogos-de-fe/jogo-fe-detalhe/jogo-fe-detalhe.component.ts`
**Depends on**: T3, T4
**Reuses**: `src/app/features/desejos/desejo-detalhe/desejo-detalhe.component.ts`
**Requirement**: JDF-03, JDF-04, JDF-05, JDF-06, JDF-07

**Tools**:

- MCP: NONE
- Skill: `angular-developer`

**Done when**:

- [x] Exibe detalhes completos da aposta, estado de erro `"Aposta não encontrada."` para ID inválido e resumo financeiro respeitando `showValues`
- [x] Modal de volante valida regras por modalidade antes de salvar e atualiza `valorTotalVolantes`
- [x] Modal de resultado suporta todas as modalidades (incluindo 2 sorteios na Dupla Sena, extras e toggle premiado/valor em `Outro`), salva, edita e desfaz resultado
- [x] Lista de volantes destaca em verde dezenas/extras acertados e exibe contagem de acertos recalculada mesmo ao editar volantes após conferência
- [x] Gate check passes: `npx ng test --watch=false`
- [x] Test count: ≥ 12 testes unitários em `jogo-fe-detalhe.component.spec.ts` (12 passed)

**Tests**: unit
**Gate**: quick

---

### Phase 3: Integration & Verification

#### T7: Registrar subcoleção `jogosDeFe` no `UserDataService` + atualizar testes

**What**: Adicionar `jogosDeFe: []` em `UserDataService.userSubcollections` e atualizar `user-data.service.spec.ts` para garantir remoção dos documentos de Jogos de Fé ao excluir a conta do usuário.
**Where**: `src/app/core/services/user-data.service.ts`
**Depends on**: T3
**Reuses**: `src/app/core/services/user-data.service.spec.ts`
**Requirement**: JDF-08

**Tools**:

- MCP: NONE
- Skill: `firebase-firestore`

**Done when**:

- [x] `userSubcollections` contém `jogosDeFe: []`
- [x] `user-data.service.spec.ts` valida remoção de documentos em `users/u1/jogosDeFe`
- [x] Gate check passes: `npx ng test --watch=false`
- [x] Test count: testes existentes + validação de `jogosDeFe` passando sem regressões (252 passed)

**Tests**: unit
**Gate**: quick

---

#### T8: Configurar rotas lazy-loaded `/jogos-de-fe` e `/jogos-de-fe/:id`

**What**: Registrar as rotas protegidas por `authGuard` para `JogosDeFeComponent` e `JogoFeDetalheComponent` em `app.routes.ts`.
**Where**: `src/app/app.routes.ts`
**Depends on**: T5, T6
**Reuses**: Rotas existentes de `desejos` e `desejos/:id`
**Requirement**: JDF-01, JDF-03, JDF-08

**Tools**:

- MCP: NONE
- Skill: `angular-developer`

**Done when**:

- [x] Rotas `jogos-de-fe` e `jogos-de-fe/:id` configuradas com `loadComponent` e títulos `Meu Cofrin | Jogos de Fé` e `Meu Cofrin | Detalhes da Aposta`
- [x] Gate check passes: `npm run build`

**Tests**: none
**Gate**: build

---

#### T9: Adicionar item no menu lateral, regenerar fonte de ícones e validar front-end completo

**What**: Adicionar o link `Jogos de fé` (ícone `confirmation_number`) abaixo de `Meus desejos` em `main-layout.component.html`, executar `npm run icons` para atualizar `src/fonts/material-symbols-outlined.woff2`, atualizar/rodar testes do layout e validar a funcionalidade completa no navegador (fluxos, console limpo, mobile/desktop, Dark Mode e `showValues`).
**Where**: `src/app/core/layout/main-layout.component.html`
**Depends on**: T7, T8
**Reuses**: Item de menu `Meus desejos` em `main-layout.component.html`
**Requirement**: JDF-01, JDF-07, JDF-08

**Tools**:

- MCP: browser / Playwright (validação visual e funcional conforme `AGENTS.md`)
- Skill: `angular-developer`

**Done when**:

- [x] Item `Jogos de fé` visível no menu lateral (expandido, colapsado e mobile) navegando para `/jogos-de-fe`
- [x] `node scripts/material-symbols.mjs --check` passa com 0 ícones faltando (139 ícones)
- [x] `npm run build && npx ng test --watch=false` passam com 0 erros (38 arquivos, 253 testes)
- [x] Validação no navegador confirma fluxos CRUD, volantes, conferência de acertos, Dark Mode, responsividade (mobile/desktop), máscara `showValues` e 0 erros no console

**Tests**: unit
**Gate**: build

---

## Phase Execution Map

```
Phase 1 → Phase 2 → Phase 3

Phase 1:
  T1 → T2 → T3

Phase 2:
  T4 → T6
  T5

Phase 3:
  T7 → T9
  T8 → T9
```

---

## Task Granularity Check

| Task | Scope | Status |
| ---- | ----- | ------ |
| T1: Criar modelo e catálogo das 10 modalidades | 1 arquivo (`jogo-fe.model.ts`) | ✅ Granular |
| T2: Utilitários de domínio + testes | 1 módulo utilitário + spec | ✅ Granular |
| T3: `JogoFeService` + testes | 1 serviço + spec | ✅ Granular |
| T4: `VolantePickerComponent` + testes | 1 componente standalone + spec | ✅ Granular |
| T5: `JogosDeFeComponent` + testes | 1 página standalone + spec | ✅ Granular |
| T6: `JogoFeDetalheComponent` + testes | 1 página standalone + spec | ✅ Granular |
| T7: `UserDataService` + testes | 1 alteração de serviço + spec | ✅ Granular |
| T8: Rotas lazy-loaded | 1 alteração de rotas | ✅ Granular |
| T9: Menu lateral + ícones + validação | 1 alteração de layout + ícones + gate | ✅ Granular |

---

## Diagram-Definition Cross-Check

| Task | Depends On (task body) | Diagram Shows | Status |
| ---- | ---------------------- | ------------- | ------ |
| T1 | None | Início da Phase 1 | ✅ Match |
| T2 | T1 | T1 → T2 | ✅ Match |
| T3 | T2 | T2 → T3 | ✅ Match |
| T4 | T2 (Phase 1) | Início da Phase 2 | ✅ Match |
| T5 | T3 (Phase 1) | Independente na Phase 2 | ✅ Match |
| T6 | T3 (Phase 1), T4 (Phase 2) | T4 → T6 | ✅ Match |
| T7 | T3 (Phase 1) | Início da Phase 3 | ✅ Match |
| T8 | T5, T6 (Phase 2) | Início da Phase 3 | ✅ Match |
| T9 | T7, T8 (Phase 3) | T7 → T9, T8 → T9 | ✅ Match |

---

## Test Co-location Validation

| Task | Code Layer Created/Modified | Matrix Requires | Task Says | Status |
| ---- | --------------------------- | --------------- | --------- | ------ |
| T1: Modelo e modalidades | Model / Config | none | none | ✅ OK |
| T2: Utilitários de domínio | Domain Utils | unit | unit | ✅ OK |
| T3: `JogoFeService` | Service | unit | unit | ✅ OK |
| T4: `VolantePickerComponent` | Standalone Component | unit | unit | ✅ OK |
| T5: `JogosDeFeComponent` | Standalone Component | unit | unit | ✅ OK |
| T6: `JogoFeDetalheComponent` | Standalone Component | unit | unit | ✅ OK |
| T7: `UserDataService` | Service | unit | unit | ✅ OK |
| T8: Rotas lazy-loaded | Routing | none | none | ✅ OK |
| T9: Menu lateral + ícones + validação | Layout / Visual / UX | unit + Playwright MCP | unit | ✅ OK |
