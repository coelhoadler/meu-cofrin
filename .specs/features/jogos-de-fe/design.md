# Jogos de Fé Design

**Spec**: `.specs/features/jogos-de-fe/spec.md`
**Context**: `.specs/features/jogos-de-fe/context.md`
**Status**: Approved

---

## Architecture Approaches Evaluated

| Approach | Summary | Trade-offs | Verdict |
| -------- | ------- | ---------- | ------- |
| **1. Feature modular espelhada em `desejos` + utilitário puro de regras + `VolantePickerComponent`** | Replica a estrutura de `desejos` (`model` + `service` + listagem + detalhe), isolando as regras/parser/conferência das 10 modalidades em `jogos-de-fe.utils.ts` e o seletor híbrido de dezenas em `VolantePickerComponent` (reusado nos modais de Volante e Resultado). | Zero duplicação do seletor de dezenas entre cadastro de volante e conferência de resultado; regras de loterias 100% puras e testáveis com Vitest; componentes enxutos e fáceis de manter. | **Recommended** |
| **2. Componentes monolíticos (tudo inline em `JogoFeDetalheComponent`)** | Replica `DesejoDetalheComponent` literalmente, embutindo parser de dezenas, validação de 10 modalidades, grade clicável e conferência de resultado diretamente no componente de detalhe. | Arquivo `.ts` e `.html` com 1.200+ linhas, duplicação do volante clicável entre modal de jogo e modal de resultado, e testes unitários acoplados ao DOM. | Rejected |
| **3. Subcoleção Firestore `users/{uid}/jogosDeFe/{id}/volantes`** | Armazena cada volante como documento separado numa subcoleção em vez de array no documento da aposta. | Multiplica leituras do Firestore (1+N queries na listagem para exibir contagem/resumo) e exige atualização de limpeza aninhada; um concurso raramente passa de dezenas de volantes, cabendo confortavelmente no documento pai (igual `links` em `Desejo`). | Rejected |

---

## Architecture Overview

A funcionalidade segue exatamente o padrão arquitetural de **Meus Desejos** (`Angular 22+`, Zoneless, Standalone Components, Signals-first, Tailwind CSS v4, PrimeNG `ProgressSpinnerModule`, `ngx-currency`, Firebase Firestore + Storage), adicionando uma camada de domínio pura para regras de loteria e um subcomponente reutilizável de seleção híbrida de dezenas.

```mermaid
graph TD
    Sidebar["MainLayoutComponent (/jogos-de-fe)"] --> List["JogosDeFeComponent"]
    List -->|"click card"| Detail["JogoFeDetalheComponent (/jogos-de-fe/:id)"]
    List --> Service["JogoFeService"]
    Detail --> Service
    Detail --> Picker["VolantePickerComponent (reutilizado em Volante e Resultado)"]
    List --> Utils["jogos-de-fe.utils.ts (parser, validação, conferência, resumo)"]
    Detail --> Utils
    Picker --> Utils
    Service --> Utils
    Service --> Firestore["Cloud Firestore: users/{uid}/jogosDeFe"]
    Service --> Storage["Firebase Storage: users/{uid}/jogos-de-fe/"]
    UserData["UserDataService"] -->|"exclusão de conta"| Firestore
```

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
| --------- | -------- | ---------- |
| `DesejosComponent` & template | `src/app/features/desejos/desejos.component.ts` | Referência direta de layout (header, barra de filtros, pills, cards grid 1–4 cols, resumo financeiro no rodapé, modal com upload de imagem). |
| `DesejoDetalheComponent` & template | `src/app/features/desejos/desejo-detalhe/desejo-detalhe.component.ts` | Referência direta para tela de detalhe (card principal, métricas, card destacado de conclusão/resultado, lista de sub-itens e modais). |
| `DesejoService` | `src/app/core/services/desejo.service.ts` | Espelho para operações Firestore/Storage (`uploadBytes`, `deleteObject`, `serverTimestamp`, `deleteField`, `getCurrentUserAsync`). |
| `formatacao.utils.ts` | `src/app/core/utils/formatacao.utils.ts` | Reutilizar `formatarMoeda`, `parseFloatValor`, `formatarData`, `formatarDataHora`. |
| `NavigationHistoryService` | `src/app/core/services/navigation-history.service.ts` | Link "Voltar" inteligente no desktop e FAB mobile. |
| `AuthService` & `authGuard` | `src/app/core/auth/` | Proteção das rotas `/jogos-de-fe` e `/jogos-de-fe/:id` e resolução de `uid`. |
| `NgxCurrencyDirective` | `ngx-currency` | Máscara monetária BRL (`R$ 0,00`) nos campos de valor de volante, cota do bolão e prêmio. |
| `ProgressSpinnerModule` | `primeng/progressspinner` | Spinner de carregamento nas telas de listagem e detalhe. |

### Integration Points

| System | Integration Method |
| ------ | ------------------ |
| Angular Router | Rotas lazy-loaded `jogos-de-fe` e `jogos-de-fe/:id` dentro do bloco protegido por `authGuard` em `src/app/app.routes.ts`. |
| Sidebar Navigation | Novo item `Jogos de fé` em `src/app/core/layout/main-layout.component.html`, logo abaixo de `Meus desejos`, com ícone `confirmation_number`. |
| Material Symbols Font | Regeneração do subset de fonte com `npm run icons` (`scripts/material-symbols.mjs`) validada pelo hook `prebuild`. |
| Cloud Firestore | Subcoleção `users/{uid}/jogosDeFe`, automaticamente protegida pela regra existente `match /users/{userId}/{document=**}` em `firestore.rules`. |
| Firebase Storage | Pasta `users/{uid}/jogos-de-fe/{timestamp}_{cleanName}`, automaticamente coberta pela exclusão recursiva `users/{uid}` em `UserDataService.deleteUserStorageFiles`. |
| Account Deletion | Adição de `jogosDeFe: []` em `UserDataService.userSubcollections` (`src/app/core/services/user-data.service.ts`). |

---

## Components

### 1. Data Model & Modality Presets (`jogo-fe.model.ts`)

- **Purpose**: Define interfaces de domínio (`JogoFeAposta`, `JogoFeVolante`, `JogoFeResultado`, `JogoFeStatus`, `ResultadoConferenciaVolante`) e o catálogo de configurações das 10 modalidades (`JOGO_FE_MODALIDADES`, `MODALIDADE_CONFIGS`).
- **Location**: `src/app/core/models/jogo-fe.model.ts`
- **Interfaces**:
  - `JogoFeModalidade` — union das 9 loterias Caixa + `'Outro'`
  - `ModalidadeConfig` — regras (`minDezenas`, `maxDezenas`, `dezenasSorteio`, `minNumero`, `maxNumero`, `padLength`, `isSuperSete?`, `hasSegundoSorteio?`, `hasTrevos?`, `hasMesDaSorte?`, `hasTimeDoCoracao?`, `isLivre?`, `icone`, `corBadge`, `corGradiente`)
  - `MESES_DA_SORTE: readonly string[]` — Janeiro a Dezembro

### 2. Pure Domain Utilities (`jogos-de-fe.utils.ts`)

- **Purpose**: Encapsula toda lógica pura de parsing de dezenas, validação por modalidade, conferência de acertos e cálculos financeiros/status sem dependências do Angular ou Firebase.
- **Location**: `src/app/core/utils/jogos-de-fe.utils.ts`
- **Interfaces**:
  - `parseDezenasTexto(texto: string, config: ModalidadeConfig): { validas: number[]; invalidas: string[] }`
  - `parseColunasSuperSete(texto: string): number[][] | null`
  - `formatarDezena(numero: number, padLength?: number): string`
  - `validarVolante(modalidade: JogoFeModalidade, volante: Pick<JogoFeVolante, 'dezenas' | 'colunas' | 'trevos' | 'textoLivre'>): { valido: boolean; erro?: string }`
  - `validarResultado(modalidade: JogoFeModalidade, resultado: Partial<JogoFeResultado>): { valido: boolean; erro?: string }`
  - `conferirVolante(modalidade: JogoFeModalidade, volante: JogoFeVolante, resultado: JogoFeResultado | null | undefined): ResultadoConferenciaVolante | null`
  - `calcularTotalVolantes(volantes: JogoFeVolante[] | undefined): number`
  - `calcularCustoEfetivo(aposta: Pick<JogoFeAposta, 'isBolao' | 'valorCota' | 'valorTotalVolantes' | 'volantes'>): number`
  - `getStatusAposta(aposta: Pick<JogoFeAposta, 'resultado'>): JogoFeStatus`
  - `calcularResumoFinanceiro(apostas: JogoFeAposta[]): { totalApostado: number; totalPremios: number; saldoLiquido: number }`

### 3. Persistence Service (`JogoFeService`)

- **Purpose**: Gerencia persistência das apostas, volantes, resultados e upload/exclusão de comprovantes no Firestore e Storage.
- **Location**: `src/app/core/services/jogo-fe.service.ts`
- **Interfaces**:
  - `getApostas(): Promise<JogoFeAposta[]>`
  - `getApostaById(id: string): Promise<JogoFeAposta | null>`
  - `addAposta(data: ..., file?: File | null): Promise<string>`
  - `updateAposta(id: string, data: Partial<JogoFeAposta>, newFile?: File | null): Promise<void>`
  - `deleteAposta(id: string): Promise<void>`
  - `addVolante(apostaId: string, volante: Omit<JogoFeVolante, 'id' | 'criadoEm'>): Promise<void>`
  - `updateVolante(apostaId: string, volanteId: string, data: Partial<JogoFeVolante>): Promise<void>`
  - `removeVolante(apostaId: string, volanteId: string): Promise<void>`
  - `registrarResultado(apostaId: string, dados: Omit<JogoFeResultado, 'registradoEm'>): Promise<JogoFeResultado>`
  - `desfazerResultado(apostaId: string): Promise<void>`
- **Dependencies**: `Firestore`, `Storage`, `AuthService`, `calcularTotalVolantes`
- **Reuses**: Padrão idêntico ao `DesejoService`.

### 4. Reusable Hybrid Number Picker (`VolantePickerComponent`)

- **Purpose**: Componente standalone reutilizável para seleção híbrida de números (digitar/colar texto + grade visual clicável de bolinhas, 7 colunas para Super Sete, seletor de Trevos/Mês da Sorte/Time do Coração, e campo livre para `Outro`), operando em modo `'volante'` (respeita `minDezenas..maxDezenas`) ou `'sorteio'` (exige quantidade exata do sorteio).
- **Location**: `src/app/features/jogos-de-fe/components/volante-picker/volante-picker.component.ts`
- **Interfaces** (Signal inputs/outputs):
  - `modalidade = input.required<JogoFeModalidade>()`
  - `mode = input<'volante' | 'sorteio'>('volante')`
  - `label = input<string>('Dezenas')`
  - `dezenas = input<number[]>([])` / `dezenasChange = output<number[]>()`
  - `colunas = input<number[][]>([[], [], [], [], [], [], []])` / `colunasChange = output<number[][]>()`
  - `trevos = input<number[]>([])` / `trevosChange = output<number[]>()`
  - `mesDaSorte = input<string>('')` / `mesDaSorteChange = output<string>()`
  - `timeDoCoracao = input<string>('')` / `timeDoCoracaoChange = output<string>()`
  - `textoLivre = input<string>('')` / `textoLivreChange = output<string>()`
  - `showExtras = input<boolean>(true)`
- **Dependencies**: `MODALIDADE_CONFIGS`, `MESES_DA_SORTE`, `jogos-de-fe.utils.ts`

### 5. Listagem de Apostas (`JogosDeFeComponent`)

- **Purpose**: Tela principal `/jogos-de-fe` com listagem em cards, filtros (texto, 4 status, 10 modalidades), modal de criar/editar aposta (com bolão e upload de comprovante) e resumo financeiro reativo respeitando `showValues`.
- **Location**: `src/app/features/jogos-de-fe/jogos-de-fe.component.ts`
- **Dependencies**: `JogoFeService`, `NavigationHistoryService`, `Router`, `FormBuilder`, `NgxCurrencyDirective`, `ProgressSpinnerModule`, `jogos-de-fe.utils.ts`, `formatacao.utils.ts`
- **Reuses**: Layout, responsividade e Dark Mode de `DesejosComponent`.

### 6. Detalhe da Aposta (`JogoFeDetalheComponent`)

- **Purpose**: Tela `/jogos-de-fe/:id` com detalhes do concurso, métricas financeiras (com `showValues`), card de resultado conferido (editar/desfazer), lista de volantes com destaque visual de acertos, modal de adicionar/editar volante, modal de registrar/editar resultado e modal de editar concurso.
- **Location**: `src/app/features/jogos-de-fe/jogo-fe-detalhe/jogo-fe-detalhe.component.ts`
- **Dependencies**: `JogoFeService`, `VolantePickerComponent`, `ActivatedRoute`, `Router`, `NavigationHistoryService`, `FormBuilder`, `NgxCurrencyDirective`, `ProgressSpinnerModule`, `jogos-de-fe.utils.ts`, `formatacao.utils.ts`
- **Reuses**: Estrutura de `DesejoDetalheComponent`.

---

## Data Models

### `JogoFeAposta` (Documento em `users/{uid}/jogosDeFe/{id}`)

```typescript
export type JogoFeModalidade =
  | 'Mega-Sena'
  | 'Lotofácil'
  | 'Quina'
  | 'Lotomania'
  | 'Dupla Sena'
  | 'Timemania'
  | 'Dia de Sorte'
  | '+Milionária'
  | 'Super Sete'
  | 'Outro';

export type JogoFeStatus = 'Aguardando' | 'Premiado' | 'Não premiado';

export interface JogoFeVolante {
  id: string;
  /** Dezenas ordenadas (modalidades padrão e opcional em 'Outro'). */
  dezenas: number[];
  /** 7 colunas de dígitos 0–9 usadas exclusivamente na modalidade 'Super Sete'. */
  colunas?: number[][];
  /** Trevos (1–6) usados na '+Milionária'. */
  trevos?: number[];
  /** Mês da Sorte usado no 'Dia de Sorte'. */
  mesDaSorte?: string;
  /** Time do Coração usado na 'Timemania'. */
  timeDoCoracao?: string;
  /** Descrição livre do palpite para modalidade 'Outro' (ex: "Bilhete #42"). */
  textoLivre?: string;
  /** Valor opcional pago por este volante (R$). */
  valor?: number | null;
  observacao?: string;
  criadoEm?: string;
}

export interface JogoFeResultado {
  /** Dezenas sorteadas (1º sorteio na Dupla Sena). */
  dezenasSorteadas: number[];
  /** Dezenas do 2º sorteio (exclusivo 'Dupla Sena'). */
  dezenasSorteadas2?: number[];
  /** 7 colunas com 1 dígito sorteado cada (exclusivo 'Super Sete'). */
  colunasSorteadas?: number[][];
  /** 2 trevos sorteados (exclusivo '+Milionária'). */
  trevosSorteados?: number[];
  /** Mês sorteado ('Dia de Sorte'). */
  mesSorteado?: string;
  /** Time sorteado ('Timemania'). */
  timeSorteado?: string;
  /** Texto do resultado livre (exclusivo 'Outro'). */
  textoResultado?: string;
  /** Valor total ganho em prêmio (R$ >= 0). */
  valorPremio: number;
  /** True quando valorPremio > 0 ou marcado manualmente em 'Outro'. */
  premiado: boolean;
  /** Data/hora da conferência (ISO string). */
  conferidoEm: string;
  /** Observação opcional (ex: "Quadra no volante 2"). */
  observacao?: string;
  /** Data/hora do salvamento (ISO string). */
  registradoEm: string;
}

export interface JogoFeAposta {
  id?: string;
  nome: string;
  modalidade: JogoFeModalidade;
  numeroConcurso?: string;
  /** Data do sorteio no formato YYYY-MM-DD (opcional). */
  dataSorteio?: string;
  descricao?: string;
  imagemUrl?: string;
  imagemPath?: string;
  isBolao?: boolean;
  valorCota?: number | null;
  minhasCotas?: number | null;
  totalCotas?: number | null;
  volantes?: JogoFeVolante[];
  valorTotalVolantes?: number;
  resultado?: JogoFeResultado | null;
  criadoEm?: any;
  atualizadoEm?: any;
}
```

### `ResultadoConferenciaVolante` (Calculado em memória)

```typescript
export interface ResultadoConferenciaVolante {
  dezenasAcertadas: Set<number>;
  totalAcertos: number;
  /** Dupla Sena - 2º sorteio */
  dezenasAcertadas2?: Set<number>;
  totalAcertos2?: number;
  /** Super Sete - índices das colunas acertadas (0..6) */
  colunasAcertadas?: Set<number>;
  /** +Milionária */
  trevosAcertados?: Set<number>;
  totalTrevosAcertados?: number;
  /** Dia de Sorte */
  acertouMes?: boolean;
  /** Timemania */
  acertouTime?: boolean;
}
```

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
| -------------- | -------- | ----------- |
| Usuário não autenticado ao chamar serviço | `JogoFeService` lança `Error('Usuário não autenticado')` (e rotas bloqueadas por `authGuard`). | Redirecionamento pelo `authGuard` ou erro tratado. |
| Imagem > 5MB ou tipo não `image/*` | Validação no `onFileSelected` antes de ler/enviar. | Exibe alerta inline `"A imagem deve ter no máximo 5MB."` / `"Selecione um arquivo de imagem válido."` no modal. |
| Dezenas fora da regra da modalidade | `validarVolante` / `validarResultado` retorna `{ valido: false, erro }` antes de persistir. | Exibe erro inline no modal indicando min/max e intervalo esperados, mantendo os números preenchidos. |
| Erro de rede/Firestore/Storage ao salvar | `try/catch/finally` restaura `isSaving.set(false)` e preenche `errorMessage`. | Exibe banner vermelho no modal sem fechá-lo e sem perder os dados digitados. |
| Falha ao deletar imagem antiga no Storage | `deleteImagem` captura e loga `console.warn`. | Documento continua sendo atualizado/excluído normalmente no Firestore. |
| ID inexistente em `/jogos-de-fe/:id` | `getApostaById` retorna `null`; componente seta `errorMessage`. | Exibe card de erro `"Aposta não encontrada."` com link de retorno para `/jogos-de-fe`. |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
| ------- | -------------------- | ------ | ---------- |
| Subsetting automático da fonte Material Symbols falha no `prebuild` se um ícone novo não for regenerado | `scripts/material-symbols.mjs:193` e `package.json:7` | `npm run build` falha no `prebuild` se adicionarmos novos ícones sem rodar `npm run icons`. | Incluir execução de `npm run icons` na fase de integração (T9) e validar com `npm run build`. |
| Mapa manual de subcoleções na exclusão de conta | `src/app/core/services/user-data.service.ts:74` | Apagar conta deixaria documentos órfãos em `users/{uid}/jogosDeFe`. | Tarefa dedicada (T7) adicionando `jogosDeFe: []` e teste unitário correspondente em `user-data.service.spec.ts`. |
| Máscara `showValues` não aplicada efetivamente em `DesejosComponent` | `src/app/features/desejos/desejos.component.ts:55` | Copiar o padrão de `DesejosComponent` sem aplicar a máscara violaria `AGENTS.md` e `JDF-07`. | Implementar helper `formatMoedaDisplay` que retorna `'••••'` sempre que `!this.showValues()` em ambos os componentes de Jogos de Fé, com testes unitários cobrindo `showValues = false`. |
| Super Sete permite números repetidos entre colunas diferentes | Regra de domínio da Caixa | Tratar Super Sete como `Set<number>` corromperia jogos válidos e o cálculo de acertos posicionais. | Modelar `colunas?: number[][]` (7 colunas independentes) com parser, validador, UI em 7 colunas e conferência posicional dedicados. |

---

## Tech Decisions (only non-obvious ones)

| Decision | Choice | Rationale |
| -------- | ------ | --------- |
| Armazenamento dos volantes | Array `volantes: JogoFeVolante[]` dentro do documento `JogoFeAposta` em `users/{uid}/jogosDeFe` | Mantém paridade com `Desejo.links`, permite carregar toda a listagem com 1 query Firestore e atualizações atômicas do `valorTotalVolantes`. |
| Isolamento da lógica de loterias | Módulo puro `jogos-de-fe.utils.ts` fora dos componentes e serviços | Permite testes unitários exaustivos das 10 modalidades e conferência de acertos sem overhead de `TestBed` ou mocks do Firebase. |
| Seletor híbrido de dezenas reutilizável | `VolantePickerComponent` com `mode: 'volante' \| 'sorteio'` | Elimina duplicação entre modal de volante e modal de resultado (incluindo os 2 sorteios da Dupla Sena). |
| Nome de ícones Material Symbols | Reutilizar ícones já presentes na fonte quando possível + `confirmation_number` para menu/cards (rodando `npm run icons`) | Mantém o arquivo `.woff2` enxuto e evita regressões no `prebuild`. |
