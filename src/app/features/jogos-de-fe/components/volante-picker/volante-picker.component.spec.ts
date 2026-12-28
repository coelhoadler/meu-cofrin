import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { VolantePickerComponent } from './volante-picker.component';

describe('VolantePickerComponent', () => {
  let fixture: ComponentFixture<VolantePickerComponent>;
  let component: VolantePickerComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VolantePickerComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(VolantePickerComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('modalidade', 'Mega-Sena');
    fixture.detectChanges();
  });

  it('deve renderizar grade de 01 a 60 para Mega-Sena', () => {
    expect(component.numerosGrade()).toHaveLength(60);
    expect(component.numerosGrade()[0]).toBe(1);
    expect(component.numerosGrade()[59]).toBe(60);
  });

  it('deve converter texto colado e emitir dezenas ordenadas e deduplicadas', () => {
    const emitidos: number[][] = [];
    component.dezenasChange.subscribe(v => emitidos.push(v));

    component.onTextoInput({ target: { value: '59, 04 - 23 04 12 35 48' } } as unknown as Event);

    expect(emitidos[emitidos.length - 1]).toEqual([4, 12, 23, 35, 48, 59]);
    expect(component.tokensInvalidos()).toEqual([]);
  });

  it('deve selecionar e desselecionar dezenas via clique no volante visual', () => {
    const emitidos: number[][] = [];
    component.dezenasChange.subscribe(v => emitidos.push(v));

    component.toggleDezena(12);
    expect(emitidos[emitidos.length - 1]).toEqual([12]);

    fixture.componentRef.setInput('dezenas', [12]);
    fixture.detectChanges();

    component.toggleDezena(4);
    expect(emitidos[emitidos.length - 1]).toEqual([4, 12]);

    fixture.componentRef.setInput('dezenas', [4, 12]);
    fixture.detectChanges();

    component.toggleDezena(12);
    expect(emitidos[emitidos.length - 1]).toEqual([4]);
  });

  it('deve limitar seleção ao máximo do sorteio quando mode="sorteio"', () => {
    fixture.componentRef.setInput('mode', 'sorteio');
    fixture.componentRef.setInput('dezenas', [1, 2, 3, 4, 5, 6]);
    fixture.detectChanges();

    const emitidos: number[][] = [];
    component.dezenasChange.subscribe(v => emitidos.push(v));

    component.toggleDezena(7);
    expect(emitidos).toHaveLength(0);
  });

  it('deve exibir e alternar Trevos na modalidade +Milionária', () => {
    fixture.componentRef.setInput('modalidade', '+Milionária');
    fixture.detectChanges();

    const trevosEmitidos: number[][] = [];
    component.trevosChange.subscribe(v => trevosEmitidos.push(v));

    component.toggleTrevo(3);
    expect(trevosEmitidos[0]).toEqual([3]);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Trevos da Sorte');
  });

  it('deve renderizar 7 colunas e atualizar seleções no Super Sete', () => {
    fixture.componentRef.setInput('modalidade', 'Super Sete');
    fixture.detectChanges();

    const colunasEmitidas: number[][][] = [];
    component.colunasChange.subscribe(v => colunasEmitidas.push(v));

    component.toggleSuperSeteDigito(0, 5);
    expect(colunasEmitidas[0][0]).toEqual([5]);

    component.onSuperSeteTextoInput({ target: { value: '1234567' } } as unknown as Event);
    expect(colunasEmitidas[colunasEmitidas.length - 1]).toEqual([[1], [2], [3], [4], [5], [6], [7]]);
  });

  it('deve exibir seletor de Mês da Sorte no Dia de Sorte e Time do Coração na Timemania', () => {
    fixture.componentRef.setInput('modalidade', 'Dia de Sorte');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Mês da Sorte');

    fixture.componentRef.setInput('modalidade', 'Timemania');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Time do Coração');
  });

  it('deve aceitar dezenas livres e textoLivre na modalidade Outro', () => {
    fixture.componentRef.setInput('modalidade', 'Outro');
    fixture.detectChanges();

    const textos: string[] = [];
    component.textoLivreChange.subscribe(v => textos.push(v));
    component.onTextoLivreInput({ target: { value: 'Bilhete #42' } } as unknown as Event);

    expect(textos).toEqual(['Bilhete #42']);
    expect(component.numerosGrade()).toEqual([]);
  });
});
