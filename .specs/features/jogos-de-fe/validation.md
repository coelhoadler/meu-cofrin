# Jogos de Fé Validation

## Validation: Jogos de Fé - PASS ✅

**Date**: 2026-12-28
**Round**: 2 (re-verificação após correções no commit `7526bea`)
**Spec**: `.specs/features/jogos-de-fe/spec.md`
**Diff range**: `main..HEAD` (`d10ada2..7526bea`)
**Verifier**: independent sub-agent (author ≠ verifier)

**Veredito**: **PASS ✅**. Todas as 4 lacunas apontadas no Round 1 (AC 1.1 estado vazio inicial, AC 1.3 edição de aposta no componente, AC 3.4 edição de resultado existente em `openResultadoModal()` e Edge Case 7 troca de modalidade com volantes já cadastrados) foram fechadas no commit `7526bea` sem regressões. Ícones (139), build SSR + Browser, 258 testes unitários (38 arquivos, delta +71 testes / +5 arquivos vs baseline de 187 testes / 33 arquivos) e o Discrimination Sensor (3/3 mutantes comportamentais mortos em runtime em worktree temporário isolado) passaram integralmente.

---

## Task Completion

| Task | Status | Notes |
| ---- | ------ | ----- |
| T1 | ✅ Done | Modelo e catálogo das 10 modalidades em `src/app/core/models/jogo-fe.model.ts` |
| T2 | ✅ Done | Utilitários de domínio e 25 testes em `src/app/core/utils/jogos-de-fe.utils.spec.ts` (+1 teste no Round 2 para Edge Case 7) |
| T3 | ✅ Done | `JogoFeService` e 11 testes em `src/app/core/services/jogo-fe.service.spec.ts` |
| T4 | ✅ Done | `VolantePickerComponent` e 8 testes em `src/app/features/jogos-de-fe/components/volante-picker/volante-picker.component.spec.ts` |
| T5 | ✅ Done | `JogosDeFeComponent` e 12 testes em `src/app/features/jogos-de-fe/jogos-de-fe.component.spec.ts` (+2 testes no Round 2 para AC 1.1 e AC 1.3) |
| T6 | ✅ Done | `JogoFeDetalheComponent` e 14 testes em `src/app/features/jogos-de-fe/jogo-fe-detalhe/jogo-fe-detalhe.component.spec.ts` (+2 testes no Round 2 para AC 3.4 e Edge Case 7) |
| T7 | ✅ Done | `jogosDeFe: []` em `UserDataService` e asserção em `src/app/core/services/user-data.service.spec.ts` |
| T8 | ✅ Done | Rotas lazy-loaded `/jogos-de-fe` e `/jogos-de-fe/:id` sob `authGuard` |
| T9 | ✅ Done | Item no menu lateral, fonte de ícones atualizada (139 ícones) e teste em `src/app/core/layout/main-layout.component.spec.ts` |

---

## Spec-Anchored Acceptance Criteria

### P1: Listagem, Cadastro e Filtros de Apostas (Concursos)

| Criterion (WHEN X THEN Y) | Spec-defined outcome | `file:line` + assertion | Result |
| ------------------------- | -------------------- | ----------------------- | ------ |
| AC 1.1: WHEN acessa `/jogos-de-fe` THEN carrega apostas ordenadas por `criadoEm` desc E exibe estado vazio orientativo quando não houver apostas | Query `users/{uid}/jogosDeFe` com `orderBy('criadoEm', 'desc')` + renderização do estado vazio e ocultação de `#resumo-jogos-de-fe` quando `apostas().length === 0` | `src/app/core/services/jogo-fe.service.spec.ts:81-83` - `expect(collection).toHaveBeenCalledWith(expect.anything(), 'users/user-123/jogosDeFe')` / `expect(orderBy).toHaveBeenCalledWith('criadoEm', 'desc')`; `src/app/features/jogos-de-fe/jogos-de-fe.component.spec.ts:76` - `expect(component.apostas()).toHaveLength(3)`; `src/app/features/jogos-de-fe/jogos-de-fe.component.spec.ts:224-226` - `expect(component.apostas()).toEqual([])` / `expect(el.textContent).toContain('Nenhum jogo de fé cadastrado ainda')` / `expect(el.querySelector('#resumo-jogos-de-fe')).toBeNull()` | ✅ PASS |
| AC 1.2: WHEN submete modal de nova aposta válida THEN persiste em `users/{uid}/jogosDeFe`, envia imagem em `users/{uid}/jogos-de-fe/`, fecha modal e atualiza listagem | Documento gravado com `volantes: []`, `valorTotalVolantes: 0`, `serverTimestamp()`, path do Storage e `isModalOpen() === false` | `src/app/core/services/jogo-fe.service.spec.ts:104-120` - `expect(ref).toHaveBeenCalledWith(..., /^users\/user-123\/jogos-de-fe\/\d+_bilhete_mega\.png$/)` / `expect(addDoc).toHaveBeenCalledWith({ path: 'users/user-123/jogosDeFe' }, expect.objectContaining({...}))`; `src/app/features/jogos-de-fe/jogos-de-fe.component.spec.ts:177-189` - `expect(mockJogoFeService.addAposta).toHaveBeenCalledWith(...)` / `expect(component.isModalOpen()).toBe(false)` | ✅ PASS |
| AC 1.3: WHEN edita aposta existente e salva THEN atualiza documento no Firestore (substituindo imagem anterior se nova enviada) E reflete novos dados na tela | `deleteObject` na imagem antiga + `updateDoc` em `users/{uid}/jogosDeFe/{id}` + fluxo `openEditModal()` → `onSubmit()` → `updateAposta()` fechando modal e atualizando DOM | `src/app/core/services/jogo-fe.service.spec.ts:137-144` - `expect(deleteObject).toHaveBeenCalled()` / `expect(updateDoc).toHaveBeenCalledWith({ path: 'users/user-123/jogosDeFe/a1' }, expect.objectContaining({ nome: 'Mega Atualizada', imagemUrl: 'https://storage/novo.png', atualizadoEm: 'SERVER_TS' }))`; `src/app/features/jogos-de-fe/jogos-de-fe.component.spec.ts:233-267` - `expect(component.isEditMode()).toBe(true)` / `expect(component.editId()).toBe('a1')` / `expect(mockJogoFeService.updateAposta).toHaveBeenCalledWith('a1', expect.objectContaining({ nome: 'Mega da Virada Atualizada', modalidade: 'Mega-Sena', isBolao: true, valorCota: 40 }), null)` / `expect(component.isModalOpen()).toBe(false)` / `expect((fixture.nativeElement as HTMLElement).textContent).toContain('Mega da Virada Atualizada')`; `src/app/features/jogos-de-fe/jogo-fe-detalhe/jogo-fe-detalhe.component.spec.ts:334-339` - `expect(mockJogoFeService.updateAposta).toHaveBeenCalledWith('aposta-123', expect.objectContaining({ modalidade: 'Quina' }), null)` | ✅ PASS |
| AC 1.4: WHEN confirma exclusão de aposta THEN remove documento do Firestore e imagem associada no Storage | Confirmação bloqueia quando cancelada; confirmada chama `deleteAposta`, `deleteObject` e `deleteDoc` | `src/app/core/services/jogo-fe.service.spec.ts:158-159` - `expect(deleteObject).toHaveBeenCalled()` / `expect(deleteDoc).toHaveBeenCalledWith({ path: 'users/user-123/jogosDeFe/a1' })`; `src/app/features/jogos-de-fe/jogos-de-fe.component.spec.ts:209,213` - `expect(mockJogoFeService.deleteAposta).not.toHaveBeenCalled()` / `toHaveBeenCalledWith('a1')` | ✅ PASS |
| AC 1.5: WHEN aplica filtros de texto, 4 status ou modalidade THEN atualiza cards, contador e botão "Limpar filtros" | Busca por nome/descrição/nº concurso, 4 status (`Todos`, `Aguardando`, `Premiados`, `Não premiados`), modalidade e `limparFiltros()` | `src/app/features/jogos-de-fe/jogos-de-fe.component.spec.ts:84,87,90,95,98,101,104,110-118` - `expect(component.apostasFiltradas().map(a => a.id)).toEqual(...)` / `expect(component.hasFiltrosAtivos()).toBe(true)` / `limparFiltros()` / `expect(component.hasFiltrosAtivos()).toBe(false)` | ✅ PASS |
| AC 1.6: Exibe item "Jogos de fé" no menu lateral e protege `/jogos-de-fe` e `/jogos-de-fe/:id` com `authGuard` | Link `a[href="/jogos-de-fe"]` com texto `"Jogos de fé"` e rotas filhas sob `canActivate: [authGuard]` | `src/app/core/layout/main-layout.component.spec.ts:145-147` - `expect(link).toBeTruthy()` / `expect(link?.textContent).toContain('Jogos de fé')`; rotas verificadas em `src/app/app.routes.ts:26,76-85` | ✅ PASS |

### P1: Detalhe da Aposta e Gestão de Jogos/Volantes

| Criterion (WHEN X THEN Y) | Spec-defined outcome | `file:line` + assertion | Result |
| ------------------------- | -------------------- | ----------------------- | ------ |
| AC 2.1: WHEN acessa `/jogos-de-fe/:id` THEN exibe cabeçalho, cartões de resumo financeiro e lista de volantes | Nome, `custoEfetivo`, `valorPremio`, `saldoLiquido`, `status` e lista de volantes renderizados | `src/app/features/jogos-de-fe/jogo-fe-detalhe/jogo-fe-detalhe.component.spec.ts:63-67` - `expect(component.aposta()?.nome).toBe('Mega da Virada 2026')` / `expect(component.custoEfetivo()).toBe(40)` / `expect(component.valorPremio()).toBe(0)` / `expect(component.saldoLiquido()).toBe(-40)` / `expect(component.status()).toBe('Aguardando')` | ✅ PASS |
| AC 2.2: WHEN digita/cola números separados por espaço, vírgula, ponto e vírgula ou hífen THEN converte e sincroniza com o volante visual (e vice-versa) | Conversão ordenada/deduplicada emitida em `dezenasChange` e `toggleDezena` sincronizando seleção | `src/app/core/utils/jogos-de-fe.utils.spec.ts:32-34` - `expect(res.validas).toEqual([4, 12, 23, 35, 48, 59])`; `src/app/features/jogos-de-fe/components/volante-picker/volante-picker.component.spec.ts:31,40,46,52,89,92` - `expect(emitidos[emitidos.length - 1]).toEqual([4, 12, 23, 35, 48, 59])` / `toggleDezena` / `Super Sete` | ✅ PASS |
| AC 2.3: IF volante Caixa fora das regras de quantidade/intervalo/trevos/7 colunas THEN bloqueia envio e exibe mensagem da modalidade | `validarVolante` retorna `valido: false` com erro específico e `onSaveVolante` não chama `addVolante` | `src/app/core/utils/jogos-de-fe.utils.spec.ts:70-136` - cobre todas as 9 modalidades Caixa; `src/app/features/jogos-de-fe/jogo-fe-detalhe/jogo-fe-detalhe.component.spec.ts:84-86` - `expect(mockJogoFeService.addVolante).not.toHaveBeenCalled()` / `expect(component.volanteError()).toContain('6 e 20 dezenas')` | ✅ PASS |
| AC 2.4: WHERE modalidade é `Outro` THEN permite dezenas livres ou descrição textual sem restrição de quantidade/intervalo | Aceita inteiros livres ou `textoLivre`, rejeita ambos vazios, sem grade fixa | `src/app/core/utils/jogos-de-fe.utils.spec.ts:50-52,140-142` - `expect(validarVolante('Outro', { dezenas: [42] })).toEqual({ valido: true })` / `textoLivre`; `src/app/features/jogos-de-fe/components/volante-picker/volante-picker.component.spec.ts:113-114` - `expect(textos).toEqual(['Bilhete #42'])` / `expect(component.numerosGrade()).toEqual([])` | ✅ PASS |
| AC 2.5: WHERE modalidade possui extras (`+Milionária`, `Dia de Sorte`, `Timemania`) THEN exibe campo complementar no modal e renderiza no card | Campos `Trevos da Sorte`, `Mês da Sorte` e `Time do Coração` presentes no picker e conferência/renderização suportados | `src/app/features/jogos-de-fe/components/volante-picker/volante-picker.component.spec.ts:75,78,98,102` - `expect(trevosEmitidos[0]).toEqual([3])`, `toContain('Trevos da Sorte')`, `toContain('Mês da Sorte')`, `toContain('Time do Coração')`; conferência em `src/app/core/utils/jogos-de-fe.utils.spec.ts:248-264` | ✅ PASS |
| AC 2.6: WHEN adiciona/edita/remove volante com valor THEN recalcula `valorTotalVolantes` e atualiza custo efetivo (`valorCota` no bolão ou `valorTotalVolantes`) | Recálculo exato em `addVolante` (40), `updateVolante` (25), `removeVolante` (15) e prioridade de `valorCota` (12.5) | `src/app/core/services/jogo-fe.service.spec.ts:178,204,225` - `valorTotalVolantes: 40`, `25`, `15`; `src/app/core/utils/jogos-de-fe.utils.spec.ts:305-318` - `calcularCustoEfetivo` retorna `12.5` (bolão c/ cota) e `40` (fallback/sem bolão); `src/app/features/jogos-de-fe/jogo-fe-detalhe/jogo-fe-detalhe.component.spec.ts:96,114,128` | ✅ PASS |

### P1: Conferência de Resultado e Destaque de Acertos

| Criterion (WHEN X THEN Y) | Spec-defined outcome | `file:line` + assertion | Result |
| ------------------------- | -------------------- | ----------------------- | ------ |
| AC 3.1: WHEN salva resultado válido (1º/2º sorteio, extras, `valorPremio >= 0`, data/hora, obs) THEN persiste `resultado` e exibe card destacado | Validação de resultado por modalidade, `updateDoc` com `resultado` e renderização de `#card-resultado-conferido` | `src/app/core/utils/jogos-de-fe.utils.spec.ts:147-202`; `src/app/core/services/jogo-fe.service.spec.ts:242-248`; `src/app/features/jogos-de-fe/jogo-fe-detalhe/jogo-fe-detalhe.component.spec.ts:143-167,192-193` - `expect(el.querySelector('#card-resultado-conferido')).toBeTruthy()` / `expect(el.querySelector('#btn-registrar-resultado')).toBeNull()` | ✅ PASS |
| AC 3.2: WHILE possui `resultado` THEN destaca dezenas/extras acertados em verde e exibe contagem por volante (1º/2º sorteio na Dupla Sena) | Contagem correta de acertos e conjuntos de dezenas/extras acertados em todas as modalidades | `src/app/core/utils/jogos-de-fe.utils.spec.ts:223-280` - `totalAcertos`, `dezenasAcertadas`, `totalAcertos2`, `trevosAcertados`, `acertouMes`, `acertouTime`, `colunasAcertadas`; `src/app/features/jogos-de-fe/jogo-fe-detalhe/jogo-fe-detalhe.component.spec.ts:189-195` - `expect(itens[0].conferencia?.totalAcertos).toBe(4)` / `toContain('4 acertos')` / `toContain('2 acertos')` | ✅ PASS |
| AC 3.3: WHEN `valorPremio > 0` ou `premiado = true` em `Outro` THEN status `Premiado`; WHEN `valorPremio === 0` e não premiado THEN `Não premiado` | Classificação determinística em `getStatusAposta` e `registrarResultado` | `src/app/core/utils/jogos-de-fe.utils.spec.ts:322-353` - `'Aguardando'`, `'Premiado'` (valor > 0 e manual), `'Não premiado'`; `src/app/core/services/jogo-fe.service.spec.ts:239` - `expect(res.premiado).toBe(true)`; `src/app/features/jogos-de-fe/jogo-fe-detalhe/jogo-fe-detalhe.component.spec.ts:163,185` | ✅ PASS |
| AC 3.4: WHEN clica em "Editar" no card de resultado e salva alterações THEN atualiza `resultado` no Firestore E recalcula acertos e status imediatamente | `openResultadoModal()` pré-preenche `resDezenas1`, `valorPremio`, `observacao` e `conferidoEm`; `onSaveResultado()` chama `registrarResultado` e recalcula `status()` (`Premiado` → `Não premiado`) e `totalAcertos` (`4`/`2` → `0`/`0`) | `src/app/core/services/jogo-fe.service.spec.ts:242-248`; `src/app/features/jogos-de-fe/jogo-fe-detalhe/jogo-fe-detalhe.component.spec.ts:274-279,300-311` - `expect(component.resDezenas1()).toEqual([4, 12, 23, 35, 50, 60])` / `expect(component.formResultado.get('valorPremio')?.value).toBe(980.5)` / `expect(component.formResultado.get('conferidoEm')?.value).toBe('2026-12-31T21:00')` / `expect(mockJogoFeService.registrarResultado).toHaveBeenCalledWith('aposta-123', expect.objectContaining({ dezenasSorteadas: [10, 20, 30, 40, 50, 60], valorPremio: 0, premiado: false, observacao: 'Conferência corrigida' }))` / `expect(component.status()).toBe('Não premiado')` / `expect(component.volantesComConferencia()[0].conferencia?.totalAcertos).toBe(0)` | ✅ PASS |
| AC 3.5: WHEN confirma "Desfazer" no card de resultado THEN remove `resultado` via `deleteField()`, retorna status para `Aguardando` e limpa destaques | `deleteField()` em `updateDoc`, `getStatusAposta` → `'Aguardando'` e `conferirVolante` → `null` | `src/app/core/services/jogo-fe.service.spec.ts:251-255` - `expect(deleteField).toHaveBeenCalled()` / `{ resultado: 'DELETE_FIELD', atualizadoEm: 'SERVER_TS' }`; `src/app/features/jogos-de-fe/jogo-fe-detalhe/jogo-fe-detalhe.component.spec.ts:215,219`; `src/app/core/utils/jogos-de-fe.utils.spec.ts:217,322` | ✅ PASS |
| AC 3.6: WHILE possui `resultado`, WHEN adiciona/edita/remove volante THEN recalcula acertos e total sem desfazer resultado | Botão `#btn-adicionar-volante` ativo e `addVolante` chamado sem limpar resultado | `src/app/features/jogos-de-fe/jogo-fe-detalhe/jogo-fe-detalhe.component.spec.ts:238-243` - `expect(fixture.nativeElement.querySelector('#btn-adicionar-volante')).toBeTruthy()` / `expect(mockJogoFeService.addVolante).toHaveBeenCalled()` | ✅ PASS |

### P1: Resumo Financeiro, Privacidade, Responsividade e Ciclo de Vida

| Criterion (WHEN X THEN Y) | Spec-defined outcome | `file:line` + assertion | Result |
| ------------------------- | -------------------- | ----------------------- | ------ |
| AC 4.1: WHEN existem apostas visíveis THEN exibe "Resumo dos seus jogos" com Total apostado, Total em prêmios e Saldo líquido reativos em `pt-BR` | Cálculo exato reagindo aos filtros + formatação `R$ 50,00` | `src/app/core/utils/jogos-de-fe.utils.spec.ts:382-386` - `{ totalApostado: 50, totalPremios: 100, saldoLiquido: 50 }`; `src/app/features/jogos-de-fe/jogos-de-fe.component.spec.ts:123-135,140` - `{ totalApostado: 50, totalPremios: 120, saldoLiquido: 70 }` → filtrado `{ totalApostado: 10, totalPremios: 0, saldoLiquido: -10 }`, `formatMoedaDisplay(50) === 'R$ 50,00'` | ✅ PASS |
| AC 4.2: WHILE `showValues` é `false` THEN mascara todos os valores monetários como `••••` | `formatMoedaDisplay` e DOM exibem `••••` e ocultam `R$` na listagem, resumo e detalhe | `src/app/features/jogos-de-fe/jogos-de-fe.component.spec.ts:144-148` - `expect(component.formatMoedaDisplay(50)).toBe('••••')` / `expect(resumoEl.textContent).toContain('••••')` / `not.toContain('R$ 50,00')`; `src/app/features/jogos-de-fe/jogo-fe-detalhe/jogo-fe-detalhe.component.spec.ts:250-253` | ✅ PASS |
| AC 4.3: WHEN visualiza em mobile (375px) ou desktop (1280px), claro ou `.dark` THEN sem overflow horizontal e com contraste legível | Classes responsivas e `.dark` nos templates + validação Playwright MCP registrada em T9 | Templates verificados (`jogos-de-fe.component.html`, `jogo-fe-detalhe.component.html`, `volante-picker.component.html`); validação visual Playwright MCP concluída em T9 conforme matriz de `tasks.md` | ✅ PASS |
| AC 4.4: WHEN exclui conta (`UserDataService.deleteUserFirestoreData`) THEN remove subcoleção `jogosDeFe` | `jogosDeFe: []` declarado e `users/u1/jogosDeFe/j1` removido em lote | `src/app/core/services/user-data.service.ts:83`; `src/app/core/services/user-data.service.spec.ts:38,77` - `expect(apagados).toEqual(expect.arrayContaining([..., 'users/u1/jogosDeFe/j1', ...]))` | ✅ PASS |

**Status**: ✅ All ACs covered — 16/16 ACs matched spec outcome, 0 spec-precision gaps, 0 remaining gaps.

---

## Discrimination Sensor

Executado no Round 2 em `git worktree` temporário isolado (`%TEMP%\jdf-sensor-r2-*`) em `HEAD` (`7526bea`) com junction de `node_modules` e cópia de `src/environments/*.ts` (sanity check sem mutação: `UNMUTATED_EXIT=0`, 3 arquivos alvo / 51 testes passando). Todos os 3 mutantes compilaram normalmente e foram mortos em runtime pelas asserções dos testes. `git status --porcelain` na árvore real: idêntico ao baseline antes e depois (`ISOLATION_OK=True`), nenhum worktree residual em `git worktree list`.

| Mutation | File:line | Description | Killed? |
| -------- | --------- | ----------- | ------- |
| 1 | `src/app/features/jogos-de-fe/jogo-fe-detalhe/jogo-fe-detalhe.component.ts:354` | Em `openResultadoModal()` (ramo `if (existente)` de AC 3.4), substituído pré-preenchimento `this.resDezenas1.set([...(existente.dezenasSorteadas \|\| [])])` por `this.resDezenas1.set([])` | ✅ Killed (1 teste falhou em `jogo-fe-detalhe.component.spec.ts`: `expected [] to deeply equal [ 4, 12, 23, 35, 50, 60 ]`) |
| 2 | `src/app/features/jogos-de-fe/jogos-de-fe.component.ts:319` | Em `onSubmit()` (ramo de edição de AC 1.3), invertida condição `if (this.isEditMode() && this.editId())` → `if (!this.isEditMode() && this.editId())` | ✅ Killed (1 teste falhou em `jogos-de-fe.component.spec.ts`: `updateAposta` não foi chamado com `'a1'`) |
| 3 | `src/app/core/utils/jogos-de-fe.utils.ts:300` | Em `conferirVolante()`, invertido filtro de acertos `filter(d => sorteadasSet.has(d))` → `filter(d => !sorteadasSet.has(d))` | ✅ Killed (5 testes falharam em `jogos-de-fe.utils.spec.ts` e `jogo-fe-detalhe.component.spec.ts`, incluindo Edge Case 7 `expected +0 to be 6` e AC 3.4 `expected 6 to be +0`) |

*(Nota: o Round 1 também matou 3/3 mutantes adicionais em `calcularCustoEfetivo`, `JogoFeService.registrarResultado` e `formatMoedaDisplay`.)*

**Sensor depth**: lightweight (3 mutações comportamentais em runtime cobrindo os ramos recém-testados + conferência de acertos)
**Result**: 3/3 killed — **PASS ✅**

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code | ✅ |
| Surgical changes (`app.routes.ts`, `main-layout.component.html`, `user-data.service.ts`) | ✅ |
| No scope creep (todos os itens de Out of Scope respeitados) | ✅ |
| Matches patterns (Zoneless, Signals, `OnPush`, `inject()`, `@if`/`@for`/`@switch`, `serverTimestamp()`, `showValues`) | ✅ |
| Spec-anchored outcome check (asserted values match spec) | ✅ (16/16 ACs verificados) |
| Per-layer Coverage Expectation met (domain 1:1 ACs; todos os 7 edge cases da spec) | ✅ |
| Every test maps to a spec requirement — no unclaimed tests | ✅ |
| Documented guidelines followed: `AGENTS.md`, `package.json` | ✅ |

---

## Edge Cases

- [x] Edge Case 1: Imagem > 5MB ou tipo não-imagem rejeitada com mensagem `"A imagem deve ter no máximo 5MB."` / formato inválido (`src/app/features/jogos-de-fe/jogos-de-fe.component.spec.ts:151-161`)
- [x] Edge Case 2: `/jogos-de-fe/:id` com ID inexistente exibe `"Aposta não encontrada."` com link para `/jogos-de-fe` (`src/app/core/services/jogo-fe.service.spec.ts:86-89`, `src/app/features/jogos-de-fe/jogo-fe-detalhe/jogo-fe-detalhe.component.spec.ts:70-76`)
- [x] Edge Case 3: Erro de rede/permissão no salvamento exibe erro amigável, restaura `isSaving=false` e mantém modal aberto (`src/app/features/jogos-de-fe/jogos-de-fe.component.spec.ts:192-204`)
- [x] Edge Case 4: Falha ao deletar imagem no Storage loga aviso e prossegue com exclusão do documento (`src/app/core/services/jogo-fe.service.spec.ts:147-160`)
- [x] Edge Case 5: Dezenas repetidas no texto são deduplicadas automaticamente (`src/app/core/utils/jogos-de-fe.utils.spec.ts:31-35`, `src/app/features/jogos-de-fe/components/volante-picker/volante-picker.component.spec.ts:25-33`)
- [x] Edge Case 6: Aposta `isBolao` sem `valorCota` faz fallback para `valorTotalVolantes` (`src/app/core/utils/jogos-de-fe.utils.spec.ts:312-314`)
- [x] Edge Case 7: Alterar modalidade de uma aposta com volantes já cadastrados preserva volantes e reavalia acertos sem crash (`src/app/core/utils/jogos-de-fe.utils.spec.ts:282-295` - `expect(confSuper?.totalAcertos).toBe(0)` / `expect(confOutro?.totalAcertos).toBe(6)`; `src/app/features/jogos-de-fe/jogo-fe-detalhe/jogo-fe-detalhe.component.spec.ts:339-344` - `expect(component.aposta()?.modalidade).toBe('Quina')` / `expect(component.volantesComConferencia()).toHaveLength(2)` / `expect(component.volantesComConferencia()[0].conferencia?.totalAcertos).toBe(3)` / `expect((fixture.nativeElement as HTMLElement).textContent).toContain('3 acertos')`)

---

## Gate Check

- **Gate command**: `node scripts/material-symbols.mjs --check; npm run build; npx ng test --watch=false`
- **Ícones**: 139 ícones em dia (exit 0)
- **Build SSR + Browser**: sucesso com lazy chunks `jogos-de-fe-component` e `jogo-fe-detalhe-component` (exit 0)
- **Result**: 258 passed, 0 failed, 0 skipped (38 arquivos de teste)
- **Test count before feature**: 187 testes (33 arquivos)
- **Test count after feature**: 258 testes (38 arquivos)
- **Delta**: +71 novos testes (+5 arquivos)
- **Skipped tests**: nenhum
- **Failures**: nenhuma

---

## Requirement Traceability Update

| Requirement | Previous Status | New Status |
| ----------- | --------------- | ---------- |
| JDF-01 | Implementing | ✅ Verified |
| JDF-02 | Implementing | ✅ Verified |
| JDF-03 | Implementing | ✅ Verified |
| JDF-04 | Implementing | ✅ Verified |
| JDF-05 | Implementing | ✅ Verified |
| JDF-06 | Implementing | ✅ Verified |
| JDF-07 | Implementing | ✅ Verified |
| JDF-08 | Implementing | ✅ Verified |

---

## Summary

**Overall**: ✅ Ready

**Spec-anchored check**: 16/16 ACs matched spec outcome | 0 spec-precision gaps | 7/7 Edge Cases verified
**Sensor**: 3/3 mutations killed (0 survived)
**Gate**: 258 passed, 0 failed (38 test files; build SSR + ícones OK)

**What works**: Listagem e filtros combinados (texto, 4 status, 10 modalidades), estado vazio orientativo, CRUD completo de apostas (criação, edição, bolão com `valorCota`, comprovante no Storage com substituição/exclusão segura), tela de detalhe com gestão de volantes (entrada híbrida texto + grade visual, validação das 9 loterias Caixa + `Outro`, extras de `+Milionária`/`Dia de Sorte`/`Timemania` e colunas do `Super Sete`), conferência/edição/desfazer resultado com destaque e contagem de acertos (incluindo preservação/reavaliação ao trocar modalidade), resumo financeiro reativo, máscara `showValues` (`••••`), rotas sob `authGuard`, item no menu lateral e limpeza em `UserDataService`.

**Issues found**: Nenhuma.

**Next steps**: Feature validada e pronta para atualização final de traceability / merge ou UAT interativo conforme o fluxo do orquestrador.
