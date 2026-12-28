import { describe, it, expect } from 'vitest';
import {
  formatarDezena,
  parseDezenasTexto,
  parseColunasSuperSete,
  validarVolante,
  validarResultado,
  conferirVolante,
  calcularTotalVolantes,
  calcularCustoEfetivo,
  getStatusAposta,
  calcularResumoFinanceiro
} from './jogos-de-fe.utils';
import {
  JogoFeAposta,
  JogoFeResultado,
  JogoFeVolante,
  MODALIDADE_CONFIGS
} from '../models/jogo-fe.model';

describe('jogos-de-fe.utils', () => {
  describe('formatarDezena', () => {
    it('deve preencher com zero à esquerda para padLength 2 e manter 1 dígito para Super Sete', () => {
      expect(formatarDezena(4)).toBe('04');
      expect(formatarDezena(0)).toBe('00');
      expect(formatarDezena(60)).toBe('60');
      expect(formatarDezena(7, 1)).toBe('7');
    });
  });

  describe('parseDezenasTexto', () => {
    it('deve converter texto separado por espaço, vírgula, ponto e vírgula ou hífen em dezenas ordenadas e deduplicadas', () => {
      const res = parseDezenasTexto('59, 04; 23 - 04 12 35 48', MODALIDADE_CONFIGS['Mega-Sena']);
      expect(res.validas).toEqual([4, 12, 23, 35, 48, 59]);
      expect(res.invalidas).toEqual([]);
    });

    it('deve separar tokens fora do intervalo ou não numéricos em invalidas', () => {
      const res = parseDezenasTexto('00 05 61 abc 12', MODALIDADE_CONFIGS['Mega-Sena']);
      expect(res.validas).toEqual([5, 12]);
      expect(res.invalidas).toEqual(['00', '61', 'abc']);
    });

    it('deve aceitar 00 na Lotomania (intervalo 00–99)', () => {
      const res = parseDezenasTexto('00 99 50', MODALIDADE_CONFIGS['Lotomania']);
      expect(res.validas).toEqual([0, 50, 99]);
      expect(res.invalidas).toEqual([]);
    });

    it('deve aceitar qualquer número inteiro positivo na modalidade Outro', () => {
      const res = parseDezenasTexto('0 77 1042 abc', MODALIDADE_CONFIGS['Outro']);
      expect(res.validas).toEqual([0, 77, 1042]);
      expect(res.invalidas).toEqual(['abc']);
    });
  });

  describe('parseColunasSuperSete', () => {
    it('deve converter 7 dígitos seguidos ou separados em 7 colunas válidas', () => {
      expect(parseColunasSuperSete('1234567')).toEqual([[1], [2], [3], [4], [5], [6], [7]]);
      expect(parseColunasSuperSete('0,3 5 5 9 1 2 8')).toEqual([[0, 3], [5], [5], [9], [1], [2], [8]]);
    });

    it('deve retornar null quando quantidade de colunas ou dígitos for inválida', () => {
      expect(parseColunasSuperSete('1 2 3')).toBeNull();
      expect(parseColunasSuperSete('1,2,3,4 2 3 4 5 6 7')).toBeNull();
      expect(parseColunasSuperSete('a 2 3 4 5 6 7')).toBeNull();
    });
  });

  describe('validarVolante', () => {
    it('deve validar Mega-Sena (6 a 20 dezenas de 01 a 60)', () => {
      expect(validarVolante('Mega-Sena', { dezenas: [1, 2, 3, 4, 5, 6] })).toEqual({ valido: true });
      const curto = validarVolante('Mega-Sena', { dezenas: [1, 2, 3, 4, 5] });
      expect(curto.valido).toBe(false);
      expect(curto.erro).toContain('6 e 20 dezenas');

      const fora = validarVolante('Mega-Sena', { dezenas: [1, 2, 3, 4, 5, 61] });
      expect(fora.valido).toBe(false);
      expect(fora.erro).toContain('01 e 60');
    });

    it('deve validar Lotofácil (15 a 20 dezenas de 01 a 25) e Quina (5 a 15 de 01 a 80)', () => {
      const lotofacil15 = Array.from({ length: 15 }, (_, i) => i + 1);
      expect(validarVolante('Lotofácil', { dezenas: lotofacil15 })).toEqual({ valido: true });
      expect(validarVolante('Lotofácil', { dezenas: lotofacil15.slice(0, 14) }).valido).toBe(false);

      expect(validarVolante('Quina', { dezenas: [1, 20, 40, 60, 80] })).toEqual({ valido: true });
      expect(validarVolante('Quina', { dezenas: [1, 2, 3, 4] }).valido).toBe(false);
    });

    it('deve validar Lotomania (exatamente 50 dezenas de 00 a 99) e Timemania (exatamente 10 de 01 a 80)', () => {
      const loto50 = Array.from({ length: 50 }, (_, i) => i);
      expect(validarVolante('Lotomania', { dezenas: loto50 })).toEqual({ valido: true });
      const loto49 = validarVolante('Lotomania', { dezenas: loto50.slice(0, 49) });
      expect(loto49.valido).toBe(false);
      expect(loto49.erro).toContain('exatamente 50');

      const time10 = Array.from({ length: 10 }, (_, i) => i + 1);
      expect(validarVolante('Timemania', { dezenas: time10 })).toEqual({ valido: true });
      expect(validarVolante('Timemania', { dezenas: time10.slice(0, 9) }).valido).toBe(false);
    });

    it('deve validar Dupla Sena (6 a 15 de 01 a 50) e Dia de Sorte (7 a 15 de 01 a 31)', () => {
      expect(validarVolante('Dupla Sena', { dezenas: [1, 10, 20, 30, 40, 50] })).toEqual({ valido: true });
      expect(validarVolante('Dia de Sorte', { dezenas: [1, 5, 10, 15, 20, 25, 31] })).toEqual({ valido: true });
      expect(validarVolante('Dia de Sorte', { dezenas: [1, 5, 10, 15, 20, 25, 32] }).valido).toBe(false);
    });

    it('deve exigir 2 a 6 trevos válidos (1 a 6) na +Milionária', () => {
      expect(
        validarVolante('+Milionária', { dezenas: [1, 10, 20, 30, 40, 50], trevos: [1, 6] })
      ).toEqual({ valido: true });

      const semTrevo = validarVolante('+Milionária', {
        dezenas: [1, 10, 20, 30, 40, 50],
        trevos: [1]
      });
      expect(semTrevo.valido).toBe(false);
      expect(semTrevo.erro).toContain('trevos');
    });

    it('deve validar Super Sete com 7 colunas de 0 a 9 permitindo repetição entre colunas', () => {
      const valido = validarVolante('Super Sete', {
        dezenas: [],
        colunas: [[3], [3], [0, 9], [5], [5], [7], [8]]
      });
      expect(valido).toEqual({ valido: true });

      const colunaVazia = validarVolante('Super Sete', {
        dezenas: [],
        colunas: [[3], [], [1], [5], [5], [7], [8]]
      });
      expect(colunaVazia.valido).toBe(false);
      expect(colunaVazia.erro).toContain('coluna 2');
    });

    it('deve validar modalidade Outro aceitando dezenas livres OU textoLivre e rejeitando ambos vazios', () => {
      expect(validarVolante('Outro', { dezenas: [42] })).toEqual({ valido: true });
      expect(validarVolante('Outro', { dezenas: [], textoLivre: 'Rifa nº 108' })).toEqual({ valido: true });
      expect(validarVolante('Outro', { dezenas: [], textoLivre: '   ' }).valido).toBe(false);
    });
  });

  describe('validarResultado', () => {
    it('deve exigir quantidade exata do sorteio nas modalidades Caixa e ambos sorteios na Dupla Sena', () => {
      expect(
        validarResultado('Mega-Sena', { dezenasSorteadas: [4, 12, 23, 35, 48, 59], valorPremio: 0 })
      ).toEqual({ valido: true });

      expect(
        validarResultado('Mega-Sena', { dezenasSorteadas: [4, 12, 23], valorPremio: 0 }).valido
      ).toBe(false);

      expect(
        validarResultado('Dupla Sena', {
          dezenasSorteadas: [1, 2, 3, 4, 5, 6],
          dezenasSorteadas2: [10, 20, 30, 40, 45, 50],
          valorPremio: 120
        })
      ).toEqual({ valido: true });

      expect(
        validarResultado('Dupla Sena', {
          dezenasSorteadas: [1, 2, 3, 4, 5, 6],
          dezenasSorteadas2: [10, 20],
          valorPremio: 0
        }).valido
      ).toBe(false);
    });

    it('deve validar resultado de +Milionária (6 dezenas + 2 trevos), Super Sete (7 colunas) e rejeitar prêmio negativo', () => {
      expect(
        validarResultado('+Milionária', {
          dezenasSorteadas: [1, 2, 3, 4, 5, 6],
          trevosSorteados: [2, 5],
          valorPremio: 50
        })
      ).toEqual({ valido: true });

      expect(
        validarResultado('+Milionária', {
          dezenasSorteadas: [1, 2, 3, 4, 5, 6],
          trevosSorteados: [2],
          valorPremio: 50
        }).valido
      ).toBe(false);

      expect(
        validarResultado('Super Sete', {
          dezenasSorteadas: [],
          colunasSorteadas: [[1], [2], [3], [4], [5], [6], [7]],
          valorPremio: 0
        })
      ).toEqual({ valido: true });

      expect(validarResultado('Outro', { valorPremio: -10 }).valido).toBe(false);
    });
  });

  describe('conferirVolante', () => {
    const baseResultado: JogoFeResultado = {
      dezenasSorteadas: [4, 12, 23, 35, 48, 59],
      valorPremio: 0,
      premiado: false,
      conferidoEm: '2026-12-28T20:00:00.000Z',
      registradoEm: '2026-12-28T20:05:00.000Z'
    };

    it('deve retornar null quando não houver resultado registrado', () => {
      const volante: JogoFeVolante = { id: 'v1', dezenas: [4, 12, 23, 35, 48, 59] };
      expect(conferirVolante('Mega-Sena', volante, null)).toBeNull();
    });

    it('deve identificar dezenas acertadas e total de acertos na Mega-Sena', () => {
      const volante: JogoFeVolante = { id: 'v1', dezenas: [4, 12, 23, 35, 50, 60] };
      const conf = conferirVolante('Mega-Sena', volante, baseResultado);
      expect(conf?.totalAcertos).toBe(4);
      expect(Array.from(conf?.dezenasAcertadas ?? [])).toEqual([4, 12, 23, 35]);
    });

    it('deve conferir separadamente 1º e 2º sorteios na Dupla Sena', () => {
      const volante: JogoFeVolante = { id: 'v1', dezenas: [1, 2, 3, 10, 20, 30] };
      const resDupla: JogoFeResultado = {
        ...baseResultado,
        dezenasSorteadas: [1, 2, 3, 4, 5, 6],
        dezenasSorteadas2: [10, 20, 30, 40, 41, 42]
      };
      const conf = conferirVolante('Dupla Sena', volante, resDupla);
      expect(conf?.totalAcertos).toBe(3);
      expect(conf?.totalAcertos2).toBe(3);
      expect(Array.from(conf?.dezenasAcertadas2 ?? [])).toEqual([10, 20, 30]);
    });

    it('deve conferir trevos na +Milionária, Mês no Dia de Sorte e Time na Timemania (case-insensitive)', () => {
      const confMil = conferirVolante(
        '+Milionária',
        { id: 'v1', dezenas: [1, 2, 3, 4, 5, 6], trevos: [2, 4] },
        { ...baseResultado, dezenasSorteadas: [1, 2, 10, 20, 30, 40], trevosSorteados: [2, 6] }
      );
      expect(confMil?.totalAcertos).toBe(2);
      expect(confMil?.totalTrevosAcertados).toBe(1);
      expect(confMil?.trevosAcertados?.has(2)).toBe(true);

      const confDia = conferirVolante(
        'Dia de Sorte',
        { id: 'v2', dezenas: [1, 2, 3, 4, 5, 6, 7], mesDaSorte: 'Abril' },
        { ...baseResultado, dezenasSorteadas: [1, 2, 3, 10, 11, 12, 13], mesSorteado: 'abril' }
      );
      expect(confDia?.acertouMes).toBe(true);

      const confTime = conferirVolante(
        'Timemania',
        { id: 'v3', dezenas: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], timeDoCoracao: '  Flamengo ' },
        { ...baseResultado, dezenasSorteadas: [1, 2, 3, 4, 5, 6, 7], timeSorteado: 'flamengo' }
      );
      expect(confTime?.acertouTime).toBe(true);
    });

    it('deve conferir Super Sete posicionalmente por coluna', () => {
      const volante: JogoFeVolante = {
        id: 'v1',
        dezenas: [],
        colunas: [[3], [5, 8], [1], [0], [9], [2], [4]]
      };
      const resSuper: JogoFeResultado = {
        ...baseResultado,
        dezenasSorteadas: [],
        colunasSorteadas: [[3], [8], [9], [0], [1], [2], [7]]
      };
      const conf = conferirVolante('Super Sete', volante, resSuper);
      expect(conf?.totalAcertos).toBe(4);
      expect(Array.from(conf?.colunasAcertadas ?? [])).toEqual([0, 1, 3, 5]);
    });

    it('não deve falhar ao conferir volante de Mega-Sena após troca de modalidade para Super Sete ou Outro', () => {
      const volanteMega: JogoFeVolante = { id: 'v1', dezenas: [4, 12, 23, 35, 48, 59] };
      const resSuper: JogoFeResultado = {
        ...baseResultado,
        dezenasSorteadas: [],
        colunasSorteadas: [[3], [8], [9], [0], [1], [2], [7]]
      };
      const confSuper = conferirVolante('Super Sete', volanteMega, resSuper);
      expect(confSuper?.totalAcertos).toBe(0);
      expect(confSuper?.colunasAcertadas?.size).toBe(0);

      const confOutro = conferirVolante('Outro', volanteMega, baseResultado);
      expect(confOutro?.totalAcertos).toBe(6);
    });
  });

  describe('cálculos financeiros e status', () => {
    it('deve priorizar valorCota quando isBolao estiver ativo e fazer fallback para soma dos volantes', () => {
      const volantes: JogoFeVolante[] = [
        { id: '1', dezenas: [1, 2, 3, 4, 5, 6], valor: 5 },
        { id: '2', dezenas: [7, 8, 9, 10, 11, 12], valor: 35 }
      ];
      expect(calcularTotalVolantes(volantes)).toBe(40);

      expect(
        calcularCustoEfetivo({ isBolao: true, valorCota: 12.5, valorTotalVolantes: 40, volantes })
      ).toBe(12.5);

      expect(
        calcularCustoEfetivo({ isBolao: true, valorCota: null, valorTotalVolantes: 40, volantes })
      ).toBe(40);

      expect(
        calcularCustoEfetivo({ isBolao: false, valorCota: 12.5, valorTotalVolantes: 40, volantes })
      ).toBe(40);
    });

    it('deve classificar status corretamente (Aguardando, Premiado, Não premiado)', () => {
      expect(getStatusAposta({ resultado: null })).toBe('Aguardando');
      expect(
        getStatusAposta({
          resultado: {
            dezenasSorteadas: [],
            valorPremio: 150,
            premiado: true,
            conferidoEm: '',
            registradoEm: ''
          }
        })
      ).toBe('Premiado');
      expect(
        getStatusAposta({
          resultado: {
            dezenasSorteadas: [],
            valorPremio: 0,
            premiado: true,
            conferidoEm: '',
            registradoEm: ''
          }
        })
      ).toBe('Premiado');
      expect(
        getStatusAposta({
          resultado: {
            dezenasSorteadas: [],
            valorPremio: 0,
            premiado: false,
            conferidoEm: '',
            registradoEm: ''
          }
        })
      ).toBe('Não premiado');
    });

    it('deve calcular totalApostado, totalPremios e saldoLiquido no resumo financeiro', () => {
      const apostas: JogoFeAposta[] = [
        {
          id: 'a1',
          nome: 'Mega 1',
          modalidade: 'Mega-Sena',
          valorTotalVolantes: 20,
          resultado: {
            dezenasSorteadas: [1, 2, 3, 4, 5, 6],
            valorPremio: 100,
            premiado: true,
            conferidoEm: '',
            registradoEm: ''
          }
        },
        {
          id: 'a2',
          nome: 'Bolão Firma',
          modalidade: 'Mega-Sena',
          isBolao: true,
          valorCota: 30,
          valorTotalVolantes: 300,
          resultado: {
            dezenasSorteadas: [1, 2, 3, 4, 5, 6],
            valorPremio: 0,
            premiado: false,
            conferidoEm: '',
            registradoEm: ''
          }
        }
      ];

      expect(calcularResumoFinanceiro(apostas)).toEqual({
        totalApostado: 50,
        totalPremios: 100,
        saldoLiquido: 50
      });
    });
  });
});
