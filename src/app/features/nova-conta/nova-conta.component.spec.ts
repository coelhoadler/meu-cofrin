import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideEnvironmentNgxMask } from 'ngx-mask';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NovaContaComponent } from './nova-conta.component';
import { ContaService } from '../../core/services/conta.service';
import { CategoriaService } from '../../core/services/categoria.service';
import { NavigationHistoryService } from '../../core/services/navigation-history.service';

@Component({ standalone: true, template: '' })
class DummyDashboardComponent {}

describe('NovaContaComponent', () => {
  let component: NovaContaComponent;
  let fixture: ComponentFixture<NovaContaComponent>;

  const mockContaService = {
    getContaById: vi.fn(),
    getContasByParcelamentoId: vi.fn(),
    addConta: vi.fn(),
    updateConta: vi.fn(),
    addContasParceladas: vi.fn(),
    updateContasParceladas: vi.fn(),
    deleteConta: vi.fn(),
    deleteContasByParcelamentoId: vi.fn(),
    removeRecibo: vi.fn(),
  };

  const mockCategoriaService = {
    getCategorias: vi.fn(),
  };

  const mockNavigationHistory = {
    previousRoute: vi.fn(() => '/dashboard'),
  };

  const setupComponent = async (editId: string | null = null) => {
    await TestBed.configureTestingModule({
      imports: [NovaContaComponent],
      providers: [
        provideRouter([{ path: 'dashboard', component: DummyDashboardComponent }]),
        provideEnvironmentNgxMask(),
        { provide: ContaService, useValue: mockContaService },
        { provide: CategoriaService, useValue: mockCategoriaService },
        { provide: NavigationHistoryService, useValue: mockNavigationHistory },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: { get: (k: string) => (k === 'id' ? editId : null) },
              queryParamMap: { get: () => null },
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NovaContaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    mockCategoriaService.getCategorias.mockResolvedValue([
      { id: 'cat-1', nome: 'Moradia', tipo: 'Despesa' },
    ]);
    mockContaService.addConta.mockResolvedValue(undefined);
    mockContaService.addContasParceladas.mockResolvedValue(undefined);
    await setupComponent(null);
  });

  it('deve salvar parcelas com valor formatado em BRL (R$ 3.500,00)', async () => {
    component.contaForm.patchValue({
      nome: 'Abatimento Summer',
      categoriaId: 'cat-1',
      tipo: 'Despesa',
      dataVencimento: new Date(2026, 11, 10),
      valor: '7000,00',
    });

    component.toggleParcelamento({ checked: true });
    await component.onSubmit();

    expect(mockContaService.addContasParceladas).toHaveBeenCalledTimes(1);
    const [parcelasSalvas] = mockContaService.addContasParceladas.mock.calls[0];
    expect(parcelasSalvas).toHaveLength(2);
    expect(parcelasSalvas[0].valor).toBe('R$ 3.500,00');
    expect(parcelasSalvas[1].valor).toBe('R$ 3.500,00');
  });

  it('deve salvar conta normal sem centavos padronizada com 2 casas decimais', async () => {
    component.contaForm.patchValue({
      nome: 'Vale transporte',
      categoriaId: 'cat-1',
      tipo: 'Despesa',
      dataVencimento: new Date(2026, 11, 15),
      valor: '30',
    });

    await component.onSubmit();

    expect(mockContaService.addConta).toHaveBeenCalledTimes(1);
    const [contaSalva] = mockContaService.addConta.mock.calls[0];
    expect(contaSalva.valor).toBe('R$ 30,00');
  });

  it('deve formatar mensagem de divergencia de parcelas em pt-BR', () => {
    component.contaForm.patchValue({
      valor: '7000,00',
    });
    component.toggleParcelamento({ checked: true });

    const arr = component.parcelas().map((p) => ({ ...p, valor: 3000, isLocked: true }));
    component.parcelas.set(arr);
    component.recalcularParcelas();

    expect(component.errorMessage()).toBe(
      'A soma das parcelas (R$ 6.000,00) diverge do total (R$ 7.000,00). Faltam R$ 1.000,00.'
    );
  });

  it('deve carregar valor com múltiplos pontos de milhar corretamente em modo edição', async () => {
    TestBed.resetTestingModule();
    mockContaService.getContaById.mockResolvedValue({
      id: 'edit-1',
      nome: 'Imóvel',
      tipo: 'Despesa',
      mesReferencia: '2026-12',
      diaVencimento: 10,
      statusPago: false,
      valor: 'R$ 1.234.567,89',
      categoria: 'Moradia',
    });

    await setupComponent('edit-1');

    expect(component.currentValorNum()).toBe(1234567.89);
  });
});
