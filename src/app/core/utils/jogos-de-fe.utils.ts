import {
  JogoFeAposta,
  JogoFeModalidade,
  JogoFeResultado,
  JogoFeVolante,
  MODALIDADE_CONFIGS,
  ModalidadeConfig,
  ResultadoConferenciaVolante,
  JogoFeStatus
} from '../models/jogo-fe.model';

export function formatarDezena(numero: number, padLength = 2): string {
  const safe = Number.isFinite(numero) ? Math.trunc(numero) : 0;
  return padLength > 1 ? String(safe).padStart(padLength, '0') : String(safe);
}

/**
 * Converte texto digitado/colado (ex.: "04 12, 23; 35 - 48 59") em dezenas válidas
 * ordenadas e sem duplicatas, separando eventuais tokens inválidos.
 */
export function parseDezenasTexto(
  texto: string,
  config: ModalidadeConfig
): { validas: number[]; invalidas: string[] } {
  if (!texto || !texto.trim()) {
    return { validas: [], invalidas: [] };
  }

  const tokens = texto
    .trim()
    .split(/[\s,;|/\-]+/)
    .filter(Boolean);

  const validasSet = new Set<number>();
  const invalidas: string[] = [];

  for (const token of tokens) {
    if (!/^\d+$/.test(token)) {
      invalidas.push(token);
      continue;
    }
    const num = Number(token);
    if (config.isLivre) {
      if (Number.isInteger(num) && num >= 0) {
        validasSet.add(num);
      } else {
        invalidas.push(token);
      }
    } else if (Number.isInteger(num) && num >= config.minNumero && num <= config.maxNumero) {
      validasSet.add(num);
    } else {
      invalidas.push(token);
    }
  }

  return {
    validas: Array.from(validasSet).sort((a, b) => a - b),
    invalidas
  };
}

/**
 * Converte texto colado para as 7 colunas do Super Sete.
 * Aceita 7 grupos separados (ex.: "1 2 3 4 5 6 7" ou "1,2 0 5 9 3 4 8") ou 7 dígitos seguidos ("1234567").
 */
export function parseColunasSuperSete(texto: string): number[][] | null {
  const trimmed = texto?.trim();
  if (!trimmed) return null;

  if (/^\d{7}$/.test(trimmed)) {
    return trimmed.split('').map(d => [Number(d)]);
  }

  const grupos = trimmed.split(/[\s;|/\-]+/).filter(Boolean);
  if (grupos.length !== 7) return null;

  const colunas: number[][] = [];
  for (const grupo of grupos) {
    const digitosRaw = grupo.includes(',') ? grupo.split(',') : grupo.split('');
    const digitos = new Set<number>();
    for (const d of digitosRaw.filter(Boolean)) {
      if (!/^\d$/.test(d)) return null;
      digitos.add(Number(d));
    }
    if (digitos.size === 0 || digitos.size > 3) return null;
    colunas.push(Array.from(digitos).sort((a, b) => a - b));
  }

  return colunas;
}

export function validarVolante(
  modalidade: JogoFeModalidade,
  volante: Pick<JogoFeVolante, 'dezenas' | 'colunas' | 'trevos' | 'textoLivre'>
): { valido: boolean; erro?: string } {
  const config = MODALIDADE_CONFIGS[modalidade];

  if (config.isLivre) {
    const temDezenas = (volante.dezenas?.length ?? 0) > 0;
    const temTexto = !!volante.textoLivre?.trim();
    if (!temDezenas && !temTexto) {
      return {
        valido: false,
        erro: 'Informe ao menos uma dezena ou uma descrição do palpite.'
      };
    }
    return { valido: true };
  }

  if (config.isSuperSete) {
    const colunas = volante.colunas;
    if (!colunas || colunas.length !== 7) {
      return {
        valido: false,
        erro: 'Super Sete exige preenchimento das 7 colunas (dígitos de 0 a 9).'
      };
    }
    let totalMarcacoes = 0;
    for (let i = 0; i < 7; i++) {
      const col = colunas[i] ?? [];
      if (col.length < 1 || col.length > 3) {
        return {
          valido: false,
          erro: `Super Sete exige entre 1 e 3 dígitos na coluna ${i + 1} (de 0 a 9).`
        };
      }
      const unicos = new Set(col);
      if (unicos.size !== col.length || col.some(n => !Number.isInteger(n) || n < 0 || n > 9)) {
        return {
          valido: false,
          erro: `Coluna ${i + 1} do Super Sete contém dígitos inválidos (use de 0 a 9 sem repetir na mesma coluna).`
        };
      }
      totalMarcacoes += col.length;
    }
    if (totalMarcacoes < config.minDezenas || totalMarcacoes > config.maxDezenas) {
      return {
        valido: false,
        erro: `Super Sete exige entre ${config.minDezenas} e ${config.maxDezenas} marcações no total.`
      };
    }
    return { valido: true };
  }

  const dezenas = volante.dezenas ?? [];
  const unicas = new Set(dezenas);
  if (unicas.size !== dezenas.length) {
    return {
      valido: false,
      erro: `${modalidade} não permite dezenas repetidas no mesmo volante.`
    };
  }

  const foraDoIntervalo = dezenas.some(
    n => !Number.isInteger(n) || n < config.minNumero || n > config.maxNumero
  );
  if (foraDoIntervalo) {
    return {
      valido: false,
      erro: `${modalidade} aceita apenas dezenas entre ${formatarDezena(config.minNumero, config.padLength)} e ${formatarDezena(config.maxNumero, config.padLength)}.`
    };
  }

  if (dezenas.length < config.minDezenas || dezenas.length > config.maxDezenas) {
    if (config.minDezenas === config.maxDezenas) {
      return {
        valido: false,
        erro: `${modalidade} exige exatamente ${config.minDezenas} dezenas (de ${formatarDezena(config.minNumero, config.padLength)} a ${formatarDezena(config.maxNumero, config.padLength)}).`
      };
    }
    return {
      valido: false,
      erro: `${modalidade} exige entre ${config.minDezenas} e ${config.maxDezenas} dezenas (de ${formatarDezena(config.minNumero, config.padLength)} a ${formatarDezena(config.maxNumero, config.padLength)}).`
    };
  }

  if (config.hasTrevos) {
    const trevos = volante.trevos ?? [];
    const minT = config.minTrevos ?? 2;
    const maxT = config.maxTrevos ?? 6;
    const trevosUnicos = new Set(trevos);
    if (
      trevos.length < minT ||
      trevos.length > maxT ||
      trevosUnicos.size !== trevos.length ||
      trevos.some(t => !Number.isInteger(t) || t < 1 || t > 6)
    ) {
      return {
        valido: false,
        erro: `${modalidade} exige entre ${minT} e ${maxT} trevos distintos (de 1 a 6).`
      };
    }
  }

  return { valido: true };
}

export function validarResultado(
  modalidade: JogoFeModalidade,
  resultado: Partial<JogoFeResultado>
): { valido: boolean; erro?: string } {
  const config = MODALIDADE_CONFIGS[modalidade];

  if (resultado.valorPremio == null || !Number.isFinite(Number(resultado.valorPremio)) || Number(resultado.valorPremio) < 0) {
    return {
      valido: false,
      erro: 'O valor do prêmio deve ser maior ou igual a zero.'
    };
  }

  if (config.isLivre) {
    return { valido: true };
  }

  if (config.isSuperSete) {
    const cols = resultado.colunasSorteadas;
    if (
      !cols ||
      cols.length !== 7 ||
      cols.some(c => !c || c.length !== 1 || !Number.isInteger(c[0]) || c[0] < 0 || c[0] > 9)
    ) {
      return {
        valido: false,
        erro: 'Super Sete exige 1 dígito sorteado (0 a 9) em cada uma das 7 colunas.'
      };
    }
    return { valido: true };
  }

  const validarLista = (lista: number[] | undefined, rotulo: string): string | null => {
    const arr = lista ?? [];
    const unicos = new Set(arr);
    if (
      arr.length !== config.dezenasSorteio ||
      unicos.size !== arr.length ||
      arr.some(n => !Number.isInteger(n) || n < config.minNumero || n > config.maxNumero)
    ) {
      return `${rotulo} de ${modalidade} exige exatamente ${config.dezenasSorteio} dezenas distintas (de ${formatarDezena(config.minNumero, config.padLength)} a ${formatarDezena(config.maxNumero, config.padLength)}).`;
    }
    return null;
  };

  const erro1 = validarLista(
    resultado.dezenasSorteadas,
    config.hasSegundoSorteio ? 'O 1º sorteio' : 'O resultado'
  );
  if (erro1) return { valido: false, erro: erro1 };

  if (config.hasSegundoSorteio) {
    const erro2 = validarLista(resultado.dezenasSorteadas2, 'O 2º sorteio');
    if (erro2) return { valido: false, erro: erro2 };
  }

  if (config.hasTrevos) {
    const trevos = resultado.trevosSorteados ?? [];
    const expectedTrevos = config.trevosSorteio ?? 2;
    const trevosUnicos = new Set(trevos);
    if (
      trevos.length !== expectedTrevos ||
      trevosUnicos.size !== trevos.length ||
      trevos.some(t => !Number.isInteger(t) || t < 1 || t > 6)
    ) {
      return {
        valido: false,
        erro: `${modalidade} exige exatamente ${expectedTrevos} trevos sorteados distintos (de 1 a 6).`
      };
    }
  }

  return { valido: true };
}

export function conferirVolante(
  modalidade: JogoFeModalidade,
  volante: JogoFeVolante,
  resultado: JogoFeResultado | null | undefined
): ResultadoConferenciaVolante | null {
  if (!resultado) return null;

  const config = MODALIDADE_CONFIGS[modalidade];

  if (config.isSuperSete) {
    const colunasAcertadas = new Set<number>();
    const sorteadas = resultado.colunasSorteadas ?? [];
    const jogadas = volante.colunas ?? [];
    for (let i = 0; i < 7; i++) {
      const sorteado = sorteadas[i]?.[0];
      if (sorteado != null && jogadas[i]?.includes(sorteado)) {
        colunasAcertadas.add(i);
      }
    }
    return {
      dezenasAcertadas: new Set<number>(),
      totalAcertos: colunasAcertadas.size,
      colunasAcertadas
    };
  }

  const sorteadasSet = new Set(resultado.dezenasSorteadas ?? []);
  const dezenasAcertadas = new Set((volante.dezenas ?? []).filter(d => sorteadasSet.has(d)));

  const res: ResultadoConferenciaVolante = {
    dezenasAcertadas,
    totalAcertos: dezenasAcertadas.size
  };

  if (config.hasSegundoSorteio && resultado.dezenasSorteadas2) {
    const sorteadas2Set = new Set(resultado.dezenasSorteadas2);
    const dezenasAcertadas2 = new Set((volante.dezenas ?? []).filter(d => sorteadas2Set.has(d)));
    res.dezenasAcertadas2 = dezenasAcertadas2;
    res.totalAcertos2 = dezenasAcertadas2.size;
  }

  if (config.hasTrevos && resultado.trevosSorteados) {
    const trevosSet = new Set(resultado.trevosSorteados);
    const trevosAcertados = new Set((volante.trevos ?? []).filter(t => trevosSet.has(t)));
    res.trevosAcertados = trevosAcertados;
    res.totalTrevosAcertados = trevosAcertados.size;
  }

  if (config.hasMesDaSorte && resultado.mesSorteado && volante.mesDaSorte) {
    res.acertouMes =
      volante.mesDaSorte.trim().toLowerCase() === resultado.mesSorteado.trim().toLowerCase();
  }

  if (config.hasTimeDoCoracao && resultado.timeSorteado && volante.timeDoCoracao) {
    res.acertouTime =
      volante.timeDoCoracao.trim().toLowerCase() === resultado.timeSorteado.trim().toLowerCase();
  }

  return res;
}

export function calcularTotalVolantes(volantes: JogoFeVolante[] | undefined): number {
  if (!volantes || volantes.length === 0) return 0;
  return volantes.reduce((acc, v) => {
    const val = v.valor != null ? Number(v.valor) : 0;
    return acc + (Number.isFinite(val) && val > 0 ? val : 0);
  }, 0);
}

/**
 * Se for bolão com valorCota informado (>= 0), prevalece valorCota como custo efetivo.
 * Caso contrário, utiliza a soma dos valores dos volantes.
 */
export function calcularCustoEfetivo(
  aposta: Pick<JogoFeAposta, 'isBolao' | 'valorCota' | 'valorTotalVolantes' | 'volantes'>
): number {
  if (aposta.isBolao && aposta.valorCota != null) {
    const cota = Number(aposta.valorCota);
    if (Number.isFinite(cota) && cota >= 0) {
      return cota;
    }
  }
  if (aposta.valorTotalVolantes != null && Number.isFinite(Number(aposta.valorTotalVolantes))) {
    return Math.max(0, Number(aposta.valorTotalVolantes));
  }
  return calcularTotalVolantes(aposta.volantes);
}

export function getStatusAposta(aposta: Pick<JogoFeAposta, 'resultado'>): JogoFeStatus {
  if (!aposta.resultado) return 'Aguardando';
  if (aposta.resultado.premiado || Number(aposta.resultado.valorPremio) > 0) {
    return 'Premiado';
  }
  return 'Não premiado';
}

export function calcularResumoFinanceiro(apostas: JogoFeAposta[]): {
  totalApostado: number;
  totalPremios: number;
  saldoLiquido: number;
} {
  let totalApostado = 0;
  let totalPremios = 0;

  for (const aposta of apostas) {
    totalApostado += calcularCustoEfetivo(aposta);
    if (aposta.resultado && Number(aposta.resultado.valorPremio) > 0) {
      totalPremios += Number(aposta.resultado.valorPremio);
    }
  }

  return {
    totalApostado,
    totalPremios,
    saldoLiquido: totalPremios - totalApostado
  };
}
