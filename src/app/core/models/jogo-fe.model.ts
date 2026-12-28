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

export type JogoFeStatusFiltro = 'Todos' | 'Aguardando' | 'Premiados' | 'Não premiados';

export const JOGO_FE_MODALIDADES: JogoFeModalidade[] = [
  'Mega-Sena',
  'Lotofácil',
  'Quina',
  'Lotomania',
  'Dupla Sena',
  'Timemania',
  'Dia de Sorte',
  '+Milionária',
  'Super Sete',
  'Outro'
];

export const MESES_DA_SORTE: readonly string[] = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro'
];

export interface ModalidadeConfig {
  modalidade: JogoFeModalidade;
  minDezenas: number;
  maxDezenas: number;
  dezenasSorteio: number;
  minNumero: number;
  maxNumero: number;
  padLength: number;
  isSuperSete?: boolean;
  hasSegundoSorteio?: boolean;
  hasTrevos?: boolean;
  minTrevos?: number;
  maxTrevos?: number;
  trevosSorteio?: number;
  hasMesDaSorte?: boolean;
  hasTimeDoCoracao?: boolean;
  isLivre?: boolean;
  icone: string;
  corBadge: string;
  corGradiente: string;
  corBolinha: string;
}

export const MODALIDADE_CONFIGS: Record<JogoFeModalidade, ModalidadeConfig> = {
  'Mega-Sena': {
    modalidade: 'Mega-Sena',
    minDezenas: 6,
    maxDezenas: 20,
    dezenasSorteio: 6,
    minNumero: 1,
    maxNumero: 60,
    padLength: 2,
    icone: 'stars',
    corBadge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    corGradiente: 'from-emerald-600 to-teal-700',
    corBolinha: 'bg-emerald-600 text-white'
  },
  'Lotofácil': {
    modalidade: 'Lotofácil',
    minDezenas: 15,
    maxDezenas: 20,
    dezenasSorteio: 15,
    minNumero: 1,
    maxNumero: 25,
    padLength: 2,
    icone: 'grid_on',
    corBadge: 'bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-950/60 dark:text-fuchsia-300',
    corGradiente: 'from-fuchsia-600 to-purple-700',
    corBolinha: 'bg-fuchsia-600 text-white'
  },
  'Quina': {
    modalidade: 'Quina',
    minDezenas: 5,
    maxDezenas: 15,
    dezenasSorteio: 5,
    minNumero: 1,
    maxNumero: 80,
    padLength: 2,
    icone: 'looks_5',
    corBadge: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
    corGradiente: 'from-indigo-700 to-blue-900',
    corBolinha: 'bg-indigo-600 text-white'
  },
  'Lotomania': {
    modalidade: 'Lotomania',
    minDezenas: 50,
    maxDezenas: 50,
    dezenasSorteio: 20,
    minNumero: 0,
    maxNumero: 99,
    padLength: 2,
    icone: 'apps',
    corBadge: 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300',
    corGradiente: 'from-orange-500 to-amber-600',
    corBolinha: 'bg-orange-500 text-white'
  },
  'Dupla Sena': {
    modalidade: 'Dupla Sena',
    minDezenas: 6,
    maxDezenas: 15,
    dezenasSorteio: 6,
    minNumero: 1,
    maxNumero: 50,
    padLength: 2,
    hasSegundoSorteio: true,
    icone: 'looks_two',
    corBadge: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
    corGradiente: 'from-rose-700 to-red-800',
    corBolinha: 'bg-rose-600 text-white'
  },
  'Timemania': {
    modalidade: 'Timemania',
    minDezenas: 10,
    maxDezenas: 10,
    dezenasSorteio: 7,
    minNumero: 1,
    maxNumero: 80,
    padLength: 2,
    hasTimeDoCoracao: true,
    icone: 'sports_soccer',
    corBadge: 'bg-lime-100 text-lime-800 dark:bg-lime-950/60 dark:text-lime-300',
    corGradiente: 'from-lime-600 to-emerald-700',
    corBolinha: 'bg-lime-600 text-white'
  },
  'Dia de Sorte': {
    modalidade: 'Dia de Sorte',
    minDezenas: 7,
    maxDezenas: 15,
    dezenasSorteio: 7,
    minNumero: 1,
    maxNumero: 31,
    padLength: 2,
    hasMesDaSorte: true,
    icone: 'calendar_month',
    corBadge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    corGradiente: 'from-amber-500 to-yellow-600',
    corBolinha: 'bg-amber-600 text-white'
  },
  '+Milionária': {
    modalidade: '+Milionária',
    minDezenas: 6,
    maxDezenas: 12,
    dezenasSorteio: 6,
    minNumero: 1,
    maxNumero: 50,
    padLength: 2,
    hasTrevos: true,
    minTrevos: 2,
    maxTrevos: 6,
    trevosSorteio: 2,
    icone: 'diamond',
    corBadge: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
    corGradiente: 'from-blue-700 to-indigo-900',
    corBolinha: 'bg-blue-700 text-white'
  },
  'Super Sete': {
    modalidade: 'Super Sete',
    minDezenas: 7,
    maxDezenas: 21,
    dezenasSorteio: 7,
    minNumero: 0,
    maxNumero: 9,
    padLength: 1,
    isSuperSete: true,
    icone: 'view_column',
    corBadge: 'bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300',
    corGradiente: 'from-green-600 to-lime-700',
    corBolinha: 'bg-green-600 text-white'
  },
  'Outro': {
    modalidade: 'Outro',
    minDezenas: 0,
    maxDezenas: 999,
    dezenasSorteio: 0,
    minNumero: 0,
    maxNumero: 999999,
    padLength: 2,
    isLivre: true,
    icone: 'confirmation_number',
    corBadge: 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300',
    corGradiente: 'from-purple-600 to-violet-800',
    corBolinha: 'bg-purple-600 text-white'
  }
};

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
  /** Descrição livre do palpite para modalidade 'Outro'. */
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
