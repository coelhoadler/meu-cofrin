# Jogos de Fé Context

**Gathered:** 2026-12-28
**Spec:** `.specs/features/jogos-de-fe/spec.md`
**Status:** Ready for design

---

## Feature Boundary

Nova funcionalidade **Jogos de Fé** (`/jogos-de-fe` e `/jogos-de-fe/:id`) no Meu Cofrin, espelhada na UX e arquitetura de **Meus Desejos**, para cadastrar concursos/apostas de loterias da Caixa e outros jogos, gerenciar os volantes/dezenas de cada concurso, anexar foto opcional do comprovante, conferir resultados manualmente com destaque automático de acertos e acompanhar o resumo financeiro isolado dos lançamentos mensais.

---

## Implementation Decisions

### Estrutura e Navegação

- Card da listagem (`/jogos-de-fe`) = **Concurso / Aposta** (ex.: "Mega da Virada - Conc. 2810").
- Tela de detalhe (`/jogos-de-fe/:id`) = Detalhes do concurso, resumo financeiro da aposta, card de resultado conferido (quando existir) e lista de **jogos/volantes** cadastrados.
- Item `Jogos de fé` no menu lateral logo abaixo de `Meus desejos`.

### Modalidades e Regras de Dezenas

- 9 modalidades pré-configuradas da Caixa com cor/ícone próprio e validação de intervalo/quantidade de dezenas:
  - `Mega-Sena` (6–20 dezenas, 01–60)
  - `Lotofácil` (15–20 dezenas, 01–25)
  - `Quina` (5–15 dezenas, 01–80)
  - `Lotomania` (50 dezenas, 00–99)
  - `Dupla Sena` (6–15 dezenas, 01–50; 2 sorteios na conferência)
  - `Timemania` (10 dezenas, 01–80; campo extra opcional: Time do Coração)
  - `Dia de Sorte` (7–15 dezenas, 01–31; campo extra opcional: Mês da Sorte)
  - `+Milionária` (6–12 dezenas, 01–50 + 2–6 Trevos de 1–6)
  - `Super Sete` (7 colunas, dígitos 0–9, 1–3 marcações por coluna)
- Modalidade `Outro` totalmente livre (aceita dezenas livres ou descrição textual do palpite).

### Valores, Bolão e Comprovante

- Cada volante pode ter um valor opcional (somado automaticamente no concurso).
- Flag opcional `É bolão?` no concurso: permite informar o valor da sua cota (que prevalece como custo real do usuário no concurso e nos totalizadores), além de cotas opcionais.
- Upload opcional de foto/comprovante do bilhete (máx. 5MB no Firebase Storage `users/{uid}/jogos-de-fe/...`). Sem foto, exibe visual estilizado com ícone/cor da modalidade.
- Nome e Modalidade são obrigatórios no concurso; nº do concurso, data do sorteio, descrição, bolão e foto são opcionais.

### Entrada de Dezenas e Conferência de Resultado

- Entrada híbrida no cadastro de volantes (e na conferência): digitar/colar números (ex.: `"04 12 23 35 48 59"`) que se convertem em bolinhas automaticamente OU clicar em uma grade visual de bolinhas.
- Conferência manual assistida (sem API externa da Caixa): usuário registra as dezenas sorteadas e valor do prêmio (R$ 0 se não premiado); o app destaca em verde os números acertados em cada volante e exibe a contagem de acertos.
- Permite editar ou desfazer o resultado.
- Volantes continuam editáveis (adicionar/editar/excluir) mesmo após o resultado registrado, com recálculo automático de acertos e totais.

### Filtros, Resumo Financeiro e Isolamento

- 4 filtros de status na listagem: `Todos`, `Aguardando`, `Premiados`, `Não premiados`, combinados com busca textual e filtro por modalidade.
- Card de resumo financeiro reativo aos filtros: **Total apostado**, **Total em prêmios** e **Saldo líquido** (respeitando `showValues` → `••••`).
- Totalmente independente de `Meus Lançamentos` (`contas`).

### Agent's Discretion

- Escolha exata das cores/badges de cada modalidade da Caixa (alinhadas às cores tradicionais das loterias e com bom contraste em Light e Dark Mode).
- Estrutura interna de componentes auxiliares (ex.: componente reutilizável de seletor/volante de dezenas para uso nos modais de volante e resultado).
- Nome exato da subcoleção Firestore (`jogosDeFe`) e path do Storage (`users/{uid}/jogos-de-fe/`).

### Declined / Undiscussed Gray Areas → Assumptions

- Critério de `Premiado` para prêmios não monetários na modalidade `Outro`: registrado na tabela de Assumptions da spec (`valorPremio > 0` ou toggle explícito `premiado`).
- Comportamento ao alterar a modalidade de um concurso que já possui volantes: registrado nos Edge Cases da spec (preservar volantes sem quebrar renderização).

---

## Specific References

- Referência direta informada pelo usuário: funcionalidade existente **Meus Desejos** (`src/app/features/desejos/`, `src/app/core/services/desejo.service.ts`, `src/app/core/models/desejo.model.ts`).

---

## Deferred Ideas

- Busca automática de resultados via API das Loterias Caixa (com Cloud Function proxy).
- Botão "Repetir jogos em novo concurso" (Teimosinha / jogos fixos).
- Botão "Surpresinha" (gerador de dezenas aleatórias).
- Atalho/card resumo de "Jogos de Fé" no Dashboard principal.
- Integração opcional com "Meus Lançamentos" (lançar gasto da aposta ou prêmio como despesa/receita).
