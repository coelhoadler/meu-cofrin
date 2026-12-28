import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { JogoFeDetalheComponent } from './jogo-fe-detalhe.component';
import { JogoFeService } from '../../../core/services/jogo-fe.service';
import { JogoFeAposta } from '../../../core/models/jogo-fe.model';

describe('JogoFeDetalheComponent', () => {
  let component: JogoFeDetalheComponent;
  let fixture: ComponentFixture<JogoFeDetalheComponent>;

  const mockAposta: JogoFeAposta = {
    id: 'aposta-123',
    nome: 'Mega da Virada 2026',
    modalidade: 'Mega-Sena',
    numeroConcurso: '2810',
    dataSorteio: '2026-12-31',
    descricao: 'Jogos da sorte',
    valorTotalVolantes: 40,
    criadoEm: '2026-12-28T10:00:00.000Z',
    volantes: [
      { id: 'v1', dezenas: [4, 12, 23, 35, 48, 59], valor: 5, observacao: 'Jogo fixo' },
      { id: 'v2', dezenas: [1, 2, 3, 4, 5, 6, 12], valor: 35 }
    ]
  };

  const mockJogoFeService = {
    getApostaById: vi.fn().mockImplementation((id: string) =>
      Promise.resolve(id === 'aposta-123' ? structuredClone(mockAposta) : null)
    ),
    addVolante: vi.fn().mockResolvedValue(undefined),
    updateVolante: vi.fn().mockResolvedValue(undefined),
    removeVolante: vi.fn().mockResolvedValue(undefined),
    registrarResultado: vi.fn().mockResolvedValue(undefined),
    desfazerResultado: vi.fn().mockResolvedValue(undefined),
    updateAposta: vi.fn().mockResolvedValue(undefined),
    deleteAposta: vi.fn().mockResolvedValue(undefined)
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    localStorage.setItem('showValues', 'true');

    await TestBed.configureTestingModule({
      imports: [JogoFeDetalheComponent],
      providers: [
        provideRouter([]),
        { provide: JogoFeService, useValue: mockJogoFeService },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(new Map([['id', 'aposta-123']]))
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(JogoFeDetalheComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('deve carregar detalhes da aposta e calcular custo efetivo e saldo líquido', () => {
    expect(component.aposta()?.nome).toBe('Mega da Virada 2026');
    expect(component.custoEfetivo()).toBe(40);
    expect(component.valorPremio()).toBe(0);
    expect(component.saldoLiquido()).toBe(-40);
    expect(component.status()).toBe('Aguardando');
  });

  it('deve exibir erro "Aposta não encontrada." quando ID não existir', async () => {
    await component.loadAposta('id-inexistente');
    fixture.detectChanges();

    expect(component.errorMessage()).toBe('Aposta não encontrada.');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Aposta não encontrada.');
  });

  it('deve bloquear salvamento de volante fora das regras da modalidade e exibir erro', async () => {
    component.openAddVolanteModal();
    component.volanteDezenas.set([1, 2, 3, 4, 5]); // Mega-Sena exige min 6

    await component.onSaveVolante();

    expect(mockJogoFeService.addVolante).not.toHaveBeenCalled();
    expect(component.volanteError()).toContain('6 e 20 dezenas');
    expect(component.isVolanteModalOpen()).toBe(true);
  });

  it('deve salvar volante válido via JogoFeService com dezenas ordenadas e valor', async () => {
    component.openAddVolanteModal();
    component.volanteDezenas.set([59, 4, 23, 12, 48, 35]);
    component.formVolante.patchValue({ valor: 5, observacao: '  Aposta extra  ' });

    await component.onSaveVolante();

    expect(mockJogoFeService.addVolante).toHaveBeenCalledWith(
      'aposta-123',
      expect.objectContaining({
        dezenas: [4, 12, 23, 35, 48, 59],
        valor: 5,
        observacao: 'Aposta extra'
      })
    );
    expect(component.isVolanteModalOpen()).toBe(false);
  });

  it('deve abrir volante existente em modo edição e atualizar via updateVolante', async () => {
    component.openEditVolanteModal(mockAposta.volantes![0]);
    expect(component.isEditVolanteMode()).toBe(true);
    expect(component.volanteDezenas()).toEqual([4, 12, 23, 35, 48, 59]);

    component.volanteDezenas.set([4, 12, 23, 35, 48, 60]);
    await component.onSaveVolante();

    expect(mockJogoFeService.updateVolante).toHaveBeenCalledWith(
      'aposta-123',
      'v1',
      expect.objectContaining({ dezenas: [4, 12, 23, 35, 48, 60] })
    );
  });

  it('deve remover volante somente após confirmação', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
    await component.onDeleteVolante(mockAposta.volantes![0], 0);
    expect(mockJogoFeService.removeVolante).not.toHaveBeenCalled();

    confirmSpy.mockReturnValueOnce(true);
    await component.onDeleteVolante(mockAposta.volantes![0], 0);
    expect(mockJogoFeService.removeVolante).toHaveBeenCalledWith('aposta-123', 'v1');
    confirmSpy.mockRestore();
  });

  it('deve validar resultado antes de salvar (exigir 6 dezenas na Mega-Sena)', async () => {
    component.openResultadoModal();
    component.resDezenas1.set([4, 12, 23]);
    component.formResultado.patchValue({
      valorPremio: 0,
      conferidoEm: '2026-12-31T21:00'
    });

    await component.onSaveResultado();

    expect(mockJogoFeService.registrarResultado).not.toHaveBeenCalled();
    expect(component.resultadoError()).toContain('exatamente 6 dezenas');
  });

  it('deve registrar resultado válido marcando premiado=true quando valorPremio > 0', async () => {
    component.openResultadoModal();
    component.resDezenas1.set([4, 12, 23, 35, 50, 60]);
    component.formResultado.patchValue({
      valorPremio: 980.5,
      conferidoEm: '2026-12-31T21:00',
      observacao: '  Quadra!  '
    });

    await component.onSaveResultado();

    expect(mockJogoFeService.registrarResultado).toHaveBeenCalledWith(
      'aposta-123',
      expect.objectContaining({
        dezenasSorteadas: [4, 12, 23, 35, 50, 60],
        valorPremio: 980.5,
        premiado: true,
        observacao: 'Quadra!'
      })
    );
    expect(component.isResultadoModalOpen()).toBe(false);
  });

  it('deve destacar acertos e contar corretamente por volante quando resultado existir', async () => {
    mockJogoFeService.getApostaById.mockResolvedValueOnce({
      ...structuredClone(mockAposta),
      resultado: {
        dezenasSorteadas: [4, 12, 23, 35, 50, 60],
        valorPremio: 980.5,
        premiado: true,
        conferidoEm: '2026-12-31T21:00:00.000Z',
        registradoEm: '2026-12-31T21:05:00.000Z'
      }
    });

    await component.loadAposta('aposta-123');
    fixture.detectChanges();

    expect(component.status()).toBe('Premiado');
    expect(component.saldoLiquido()).toBeCloseTo(940.5);

    const itens = component.volantesComConferencia();
    expect(itens[0].conferencia?.totalAcertos).toBe(4);
    expect(itens[1].conferencia?.totalAcertos).toBe(2);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#card-resultado-conferido')).toBeTruthy();
    expect(el.querySelector('#btn-registrar-resultado')).toBeNull();
    expect(el.textContent).toContain('4 acertos');
    expect(el.textContent).toContain('2 acertos');
  });

  it('deve desfazer resultado somente após confirmação', async () => {
    mockJogoFeService.getApostaById.mockResolvedValueOnce({
      ...structuredClone(mockAposta),
      resultado: {
        dezenasSorteadas: [4, 12, 23, 35, 50, 60],
        valorPremio: 0,
        premiado: false,
        conferidoEm: '2026-12-31T21:00:00.000Z',
        registradoEm: '2026-12-31T21:05:00.000Z'
      }
    });
    await component.loadAposta('aposta-123');

    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
    await component.onDesfazerResultado();
    expect(mockJogoFeService.desfazerResultado).not.toHaveBeenCalled();

    confirmSpy.mockReturnValueOnce(true);
    await component.onDesfazerResultado();
    expect(mockJogoFeService.desfazerResultado).toHaveBeenCalledWith('aposta-123');
    confirmSpy.mockRestore();
  });

  it('deve permitir adicionar volante mesmo quando a aposta já possui resultado conferido', async () => {
    mockJogoFeService.getApostaById.mockResolvedValueOnce({
      ...structuredClone(mockAposta),
      resultado: {
        dezenasSorteadas: [4, 12, 23, 35, 50, 60],
        valorPremio: 0,
        premiado: false,
        conferidoEm: '2026-12-31T21:00:00.000Z',
        registradoEm: '2026-12-31T21:05:00.000Z'
      }
    });
    await component.loadAposta('aposta-123');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#btn-adicionar-volante')).toBeTruthy();
    component.openAddVolanteModal();
    component.volanteDezenas.set([4, 12, 23, 35, 50, 60]);
    await component.onSaveVolante();

    expect(mockJogoFeService.addVolante).toHaveBeenCalled();
  });

  it('deve mascarar valores financeiros como "••••" quando showValues for false', () => {
    component.showValues.set(false);
    fixture.detectChanges();

    expect(component.formatMoedaDisplay(40)).toBe('••••');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('••••');
    expect(el.textContent).not.toContain('R$ 40,00');
  });

  it('deve abrir modal de resultado pré-preenchido para edição e atualizar status e acertos ao salvar', async () => {
    const apostaPremiada: JogoFeAposta = {
      ...structuredClone(mockAposta),
      resultado: {
        dezenasSorteadas: [4, 12, 23, 35, 50, 60],
        valorPremio: 980.5,
        premiado: true,
        conferidoEm: new Date(2026, 11, 31, 21, 0).toISOString(),
        observacao: 'Quadra original',
        registradoEm: '2026-12-31T21:05:00.000Z'
      }
    };
    mockJogoFeService.getApostaById.mockResolvedValueOnce(apostaPremiada);
    await component.loadAposta('aposta-123');

    component.openResultadoModal();
    expect(component.isResultadoModalOpen()).toBe(true);
    expect(component.resDezenas1()).toEqual([4, 12, 23, 35, 50, 60]);
    expect(component.formResultado.get('valorPremio')?.value).toBe(980.5);
    expect(component.formResultado.get('observacao')?.value).toBe('Quadra original');
    expect(component.formResultado.get('conferidoEm')?.value).toBe('2026-12-31T21:00');

    // Edita para novas dezenas sem prêmio -> transição Premiado -> Não premiado
    component.resDezenas1.set([10, 20, 30, 40, 50, 60]);
    component.formResultado.patchValue({
      valorPremio: 0,
      observacao: 'Conferência corrigida'
    });

    const apostaNaoPremiada: JogoFeAposta = {
      ...structuredClone(mockAposta),
      resultado: {
        dezenasSorteadas: [10, 20, 30, 40, 50, 60],
        valorPremio: 0,
        premiado: false,
        conferidoEm: new Date(2026, 11, 31, 21, 0).toISOString(),
        observacao: 'Conferência corrigida',
        registradoEm: '2026-12-31T21:10:00.000Z'
      }
    };
    mockJogoFeService.getApostaById.mockResolvedValueOnce(apostaNaoPremiada);

    await component.onSaveResultado();
    fixture.detectChanges();

    expect(mockJogoFeService.registrarResultado).toHaveBeenCalledWith(
      'aposta-123',
      expect.objectContaining({
        dezenasSorteadas: [10, 20, 30, 40, 50, 60],
        valorPremio: 0,
        premiado: false,
        observacao: 'Conferência corrigida'
      })
    );
    expect(component.status()).toBe('Não premiado');
    expect(component.volantesComConferencia()[0].conferencia?.totalAcertos).toBe(0);
    expect(component.volantesComConferencia()[1].conferencia?.totalAcertos).toBe(0);
  });

  it('deve preservar volantes existentes sem erro ao alterar a modalidade da aposta e reavaliar acertos', async () => {
    const apostaAlterada: JogoFeAposta = {
      ...structuredClone(mockAposta),
      modalidade: 'Quina',
      resultado: {
        dezenasSorteadas: [4, 12, 23, 70, 80],
        valorPremio: 0,
        premiado: false,
        conferidoEm: '2026-12-31T21:00:00.000Z',
        registradoEm: '2026-12-31T21:05:00.000Z'
      }
    };
    mockJogoFeService.getApostaById.mockResolvedValueOnce(apostaAlterada);

    component.openEditApostaModal();
    component.formAposta.patchValue({ modalidade: 'Quina' });
    await component.onSaveAposta();
    fixture.detectChanges();

    expect(mockJogoFeService.updateAposta).toHaveBeenCalledWith(
      'aposta-123',
      expect.objectContaining({ modalidade: 'Quina' }),
      null
    );
    expect(component.aposta()?.modalidade).toBe('Quina');
    expect(component.volantesComConferencia()).toHaveLength(2);
    expect(component.volantesComConferencia()[0].volante.dezenas).toEqual([4, 12, 23, 35, 48, 59]);
    expect(component.volantesComConferencia()[0].conferencia?.totalAcertos).toBe(3);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('3 acertos');
  });
});
