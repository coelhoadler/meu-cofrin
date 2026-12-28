import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { JogosDeFeComponent } from './jogos-de-fe.component';
import { JogoFeService } from '../../core/services/jogo-fe.service';
import { JogoFeAposta } from '../../core/models/jogo-fe.model';

describe('JogosDeFeComponent', () => {
  let component: JogosDeFeComponent;
  let fixture: ComponentFixture<JogosDeFeComponent>;

  const mockApostas: JogoFeAposta[] = [
    {
      id: 'a1',
      nome: 'Mega da Virada 2026',
      modalidade: 'Mega-Sena',
      numeroConcurso: '2810',
      descricao: 'Bolão da família',
      isBolao: true,
      valorCota: 25,
      valorTotalVolantes: 250,
      volantes: [{ id: 'v1', dezenas: [4, 12, 23, 35, 48, 59], valor: 5 }]
    },
    {
      id: 'a2',
      nome: 'Lotofácil Independência',
      modalidade: 'Lotofácil',
      numeroConcurso: '3200',
      valorTotalVolantes: 15,
      volantes: [{ id: 'v2', dezenas: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], valor: 15 }],
      resultado: {
        dezenasSorteadas: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
        valorPremio: 120,
        premiado: true,
        conferidoEm: '2026-09-07T21:00:00.000Z',
        registradoEm: '2026-09-07T21:05:00.000Z'
      }
    },
    {
      id: 'a3',
      nome: 'Quina Semanal',
      modalidade: 'Quina',
      numeroConcurso: '6500',
      valorTotalVolantes: 10,
      volantes: [],
      resultado: {
        dezenasSorteadas: [1, 10, 20, 30, 40],
        valorPremio: 0,
        premiado: false,
        conferidoEm: '2026-10-01T20:00:00.000Z',
        registradoEm: '2026-10-01T20:05:00.000Z'
      }
    }
  ];

  const mockJogoFeService = {
    getApostas: vi.fn().mockImplementation(() => Promise.resolve(mockApostas.map(a => ({ ...a })))),
    addAposta: vi.fn().mockResolvedValue('new-id'),
    updateAposta: vi.fn().mockResolvedValue(undefined),
    deleteAposta: vi.fn().mockResolvedValue(undefined)
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    localStorage.setItem('showValues', 'true');

    await TestBed.configureTestingModule({
      imports: [JogosDeFeComponent],
      providers: [
        provideRouter([]),
        { provide: JogoFeService, useValue: mockJogoFeService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(JogosDeFeComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('deve carregar apostas no ngOnInit', () => {
    expect(component.apostas()).toHaveLength(3);
    expect(component.apostasFiltradas()).toHaveLength(3);
    expect(component.totalAguardando()).toBe(1);
    expect(component.totalPremiados()).toBe(1);
  });

  it('deve filtrar apostas por busca textual (nome, descrição e número do concurso)', () => {
    component.filtroTexto.set('2810');
    expect(component.apostasFiltradas().map(a => a.id)).toEqual(['a1']);

    component.filtroTexto.set('família');
    expect(component.apostasFiltradas().map(a => a.id)).toEqual(['a1']);

    component.filtroTexto.set('Independência');
    expect(component.apostasFiltradas().map(a => a.id)).toEqual(['a2']);
  });

  it('deve filtrar por todos os 4 status (Todos, Aguardando, Premiados, Não premiados)', () => {
    component.setStatus('Aguardando');
    expect(component.apostasFiltradas().map(a => a.id)).toEqual(['a1']);

    component.setStatus('Premiados');
    expect(component.apostasFiltradas().map(a => a.id)).toEqual(['a2']);

    component.setStatus('Não premiados');
    expect(component.apostasFiltradas().map(a => a.id)).toEqual(['a3']);

    component.setStatus('Todos');
    expect(component.apostasFiltradas()).toHaveLength(3);
  });

  it('deve filtrar por modalidade e limpar todos os filtros combinados', () => {
    component.setModalidade('Lotofácil');
    component.setStatus('Premiados');
    expect(component.apostasFiltradas().map(a => a.id)).toEqual(['a2']);
    expect(component.hasFiltrosAtivos()).toBe(true);

    component.limparFiltros();
    expect(component.filtroModalidade()).toBe('Todas');
    expect(component.filtroStatus()).toBe('Todos');
    expect(component.filtroTexto()).toBe('');
    expect(component.hasFiltrosAtivos()).toBe(false);
    expect(component.apostasFiltradas()).toHaveLength(3);
  });

  it('deve calcular resumo financeiro reativo aos filtros usando valorCota para bolão', () => {
    // Todas: a1 (25 bolão) + a2 (15) + a3 (10) = 50 apostado; prêmios = 120; saldo = +70
    expect(component.resumoFinanceiro()).toEqual({
      totalApostado: 50,
      totalPremios: 120,
      saldoLiquido: 70
    });

    component.setStatus('Não premiados');
    expect(component.resumoFinanceiro()).toEqual({
      totalApostado: 10,
      totalPremios: 0,
      saldoLiquido: -10
    });
  });

  it('deve mascarar todos os valores monetários como "••••" quando showValues for false', () => {
    component.showValues.set(true);
    expect(component.formatMoedaDisplay(50)).toBe('R$ 50,00');

    component.showValues.set(false);
    fixture.detectChanges();
    expect(component.formatMoedaDisplay(50)).toBe('••••');

    const resumoEl = fixture.nativeElement.querySelector('#resumo-jogos-de-fe') as HTMLElement;
    expect(resumoEl.textContent).toContain('••••');
    expect(resumoEl.textContent).not.toContain('R$ 50,00');
  });

  it('deve rejeitar arquivo maior que 5MB ou formato não-imagem no upload de comprovante', () => {
    const bigFile = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'grande.png', { type: 'image/png' });
    component.onFileSelected({ target: { files: [bigFile] } } as unknown as Event);
    expect(component.errorMessage()).toBe('A imagem deve ter no máximo 5MB.');
    expect(component.selectedFile()).toBeNull();

    const pdfFile = new File(['%PDF'], 'bilhete.pdf', { type: 'application/pdf' });
    component.onFileSelected({ target: { files: [pdfFile] } } as unknown as Event);
    expect(component.errorMessage()).toContain('imagem válido');
    expect(component.selectedFile()).toBeNull();
  });

  it('deve cadastrar nova aposta de bolão com valorCota via JogoFeService', async () => {
    component.openNewModal();
    component.apostaForm.patchValue({
      nome: 'Bolão Mega Especial',
      modalidade: 'Mega-Sena',
      numeroConcurso: '2900',
      isBolao: true,
      valorCota: 35,
      minhasCotas: 1,
      totalCotas: 10
    });

    await component.onSubmit();

    expect(mockJogoFeService.addAposta).toHaveBeenCalledWith(
      expect.objectContaining({
        nome: 'Bolão Mega Especial',
        modalidade: 'Mega-Sena',
        numeroConcurso: '2900',
        isBolao: true,
        valorCota: 35,
        minhasCotas: 1,
        totalCotas: 10
      }),
      null
    );
    expect(component.isModalOpen()).toBe(false);
  });

  it('deve manter o modal aberto e exibir erro amigável quando salvamento falhar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockJogoFeService.addAposta.mockRejectedValueOnce(new Error('network'));

    component.openNewModal();
    component.apostaForm.patchValue({ nome: 'Aposta Teste', modalidade: 'Quina' });

    await component.onSubmit();

    expect(component.isModalOpen()).toBe(true);
    expect(component.isSaving()).toBe(false);
    expect(component.errorMessage()).toBe('Erro ao salvar a aposta. Tente novamente.');
  });

  it('deve excluir aposta somente após confirmação do usuário', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
    await component.deleteAposta(mockApostas[0], new Event('click'));
    expect(mockJogoFeService.deleteAposta).not.toHaveBeenCalled();

    confirmSpy.mockReturnValueOnce(true);
    await component.deleteAposta(mockApostas[0], new Event('click'));
    expect(mockJogoFeService.deleteAposta).toHaveBeenCalledWith('a1');
    confirmSpy.mockRestore();
  });

  it('deve exibir estado vazio orientativo e ocultar resumo financeiro quando não houver apostas cadastradas', async () => {
    mockJogoFeService.getApostas.mockResolvedValueOnce([]);
    await component.loadApostas();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(component.apostas()).toEqual([]);
    expect(el.textContent).toContain('Nenhum jogo de fé cadastrado ainda');
    expect(el.querySelector('#resumo-jogos-de-fe')).toBeNull();
  });

  it('deve abrir modal de edição pré-preenchido e atualizar aposta existente via updateAposta', async () => {
    const apostaOriginal = mockApostas[0];
    component.openEditModal(apostaOriginal, new Event('click'));

    expect(component.isModalOpen()).toBe(true);
    expect(component.isEditMode()).toBe(true);
    expect(component.editId()).toBe('a1');
    expect(component.apostaForm.get('nome')?.value).toBe('Mega da Virada 2026');
    expect(component.apostaForm.get('isBolao')?.value).toBe(true);
    expect(component.apostaForm.get('valorCota')?.value).toBe(25);

    component.apostaForm.patchValue({
      nome: 'Mega da Virada Atualizada',
      valorCota: 40
    });

    const atualizada: JogoFeAposta = { ...apostaOriginal, nome: 'Mega da Virada Atualizada', valorCota: 40 };
    mockJogoFeService.getApostas.mockResolvedValueOnce([atualizada, mockApostas[1], mockApostas[2]]);

    await component.onSubmit();
    fixture.detectChanges();

    expect(mockJogoFeService.updateAposta).toHaveBeenCalledWith(
      'a1',
      expect.objectContaining({
        nome: 'Mega da Virada Atualizada',
        modalidade: 'Mega-Sena',
        isBolao: true,
        valorCota: 40
      }),
      null
    );
    expect(component.isModalOpen()).toBe(false);
    expect(component.apostas()[0].nome).toBe('Mega da Virada Atualizada');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Mega da Virada Atualizada');
  });
});
