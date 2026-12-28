import {
  Component,
  ChangeDetectionStrategy,
  input,
  output,
  computed,
  signal,
  effect
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  JogoFeModalidade,
  MESES_DA_SORTE,
  MODALIDADE_CONFIGS
} from '../../../../core/models/jogo-fe.model';
import {
  formatarDezena,
  parseColunasSuperSete,
  parseDezenasTexto
} from '../../../../core/utils/jogos-de-fe.utils';

@Component({
  selector: 'app-volante-picker',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './volante-picker.component.html'
})
export class VolantePickerComponent {
  modalidade = input.required<JogoFeModalidade>();
  mode = input<'volante' | 'sorteio'>('volante');
  label = input<string>('Dezenas');
  dezenas = input<number[]>([]);
  colunas = input<number[][]>([[], [], [], [], [], [], []]);
  trevos = input<number[]>([]);
  mesDaSorte = input<string>('');
  timeDoCoracao = input<string>('');
  textoLivre = input<string>('');
  showExtras = input<boolean>(true);

  dezenasChange = output<number[]>();
  colunasChange = output<number[][]>();
  trevosChange = output<number[]>();
  mesDaSorteChange = output<string>();
  timeDoCoracaoChange = output<string>();
  textoLivreChange = output<string>();

  readonly meses = MESES_DA_SORTE;
  readonly trevosDisponiveis = [1, 2, 3, 4, 5, 6];
  readonly superSeteColIndices = [0, 1, 2, 3, 4, 5, 6];
  readonly superSeteDigitos = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  readonly formatarDezena = formatarDezena;

  textoInput = signal<string>('');
  tokensInvalidos = signal<string[]>([]);
  superSeteTextoInput = signal<string>('');
  superSeteTextoErro = signal<boolean>(false);

  config = computed(() => MODALIDADE_CONFIGS[this.modalidade()]);

  numerosGrade = computed(() => {
    const cfg = this.config();
    if (cfg.isLivre || cfg.isSuperSete) return [];
    const list: number[] = [];
    for (let n = cfg.minNumero; n <= cfg.maxNumero; n++) {
      list.push(n);
    }
    return list;
  });

  dezenasSet = computed(() => new Set(this.dezenas()));
  trevosSet = computed(() => new Set(this.trevos()));

  maxDezenasPermitidas = computed(() => {
    const cfg = this.config();
    if (cfg.isLivre) return 999;
    return this.mode() === 'sorteio' ? cfg.dezenasSorteio : cfg.maxDezenas;
  });

  minDezenasExigidas = computed(() => {
    const cfg = this.config();
    if (cfg.isLivre) return 0;
    return this.mode() === 'sorteio' ? cfg.dezenasSorteio : cfg.minDezenas;
  });

  maxTrevosPermitidos = computed(() => {
    const cfg = this.config();
    return this.mode() === 'sorteio' ? (cfg.trevosSorteio ?? 2) : (cfg.maxTrevos ?? 6);
  });

  totalMarcacoesSuperSete = computed(() =>
    this.colunas().reduce((acc, col) => acc + (col?.length ?? 0), 0)
  );

  constructor() {
    // Sincroniza o texto de entrada quando as dezenas externas mudam (ex.: abrir modal em modo edição)
    effect(() => {
      const cfg = this.config();
      const atuais = this.dezenas();
      if (!cfg.isSuperSete) {
        const currentParsed = parseDezenasTexto(this.textoInput(), cfg).validas;
        if (currentParsed.join(',') !== [...atuais].sort((a, b) => a - b).join(',')) {
          this.textoInput.set(atuais.map(n => formatarDezena(n, cfg.padLength)).join(' '));
          this.tokensInvalidos.set([]);
        }
      }
    });
  }

  onTextoInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.textoInput.set(val);
    const cfg = this.config();
    const parsed = parseDezenasTexto(val, cfg);
    this.tokensInvalidos.set(parsed.invalidas);

    const limit = this.maxDezenasPermitidas();
    const clamped = parsed.validas.slice(0, limit);
    this.dezenasChange.emit(clamped);
  }

  toggleDezena(num: number): void {
    const cfg = this.config();
    const current = new Set(this.dezenas());
    if (current.has(num)) {
      current.delete(num);
    } else {
      if (current.size >= this.maxDezenasPermitidas()) return;
      current.add(num);
    }
    const sorted = Array.from(current).sort((a, b) => a - b);
    this.textoInput.set(sorted.map(n => formatarDezena(n, cfg.padLength)).join(' '));
    this.tokensInvalidos.set([]);
    this.dezenasChange.emit(sorted);
  }

  limparDezenas(): void {
    this.textoInput.set('');
    this.tokensInvalidos.set([]);
    this.dezenasChange.emit([]);
  }

  onSuperSeteTextoInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.superSeteTextoInput.set(val);
    if (!val.trim()) {
      this.superSeteTextoErro.set(false);
      this.colunasChange.emit([[], [], [], [], [], [], []]);
      return;
    }
    const parsed = parseColunasSuperSete(val);
    if (!parsed) {
      this.superSeteTextoErro.set(true);
      return;
    }
    if (this.mode() === 'sorteio' && parsed.some(c => c.length !== 1)) {
      this.superSeteTextoErro.set(true);
      return;
    }
    this.superSeteTextoErro.set(false);
    this.colunasChange.emit(parsed);
  }

  toggleSuperSeteDigito(colIndex: number, digito: number): void {
    const next = this.superSeteColIndices.map(i => [...(this.colunas()[i] ?? [])]);
    const col = next[colIndex];

    if (this.mode() === 'sorteio') {
      next[colIndex] = col.includes(digito) ? [] : [digito];
    } else if (col.includes(digito)) {
      next[colIndex] = col.filter(d => d !== digito);
    } else {
      if (col.length >= 3 || this.totalMarcacoesSuperSete() >= 21) return;
      next[colIndex] = [...col, digito].sort((a, b) => a - b);
    }

    this.superSeteTextoErro.set(false);
    this.superSeteTextoInput.set(next.map(c => c.join(',')).join(' '));
    this.colunasChange.emit(next);
  }

  isSuperSeteSelected(colIndex: number, digito: number): boolean {
    return (this.colunas()[colIndex] ?? []).includes(digito);
  }

  toggleTrevo(trevo: number): void {
    const current = new Set(this.trevos());
    if (current.has(trevo)) {
      current.delete(trevo);
    } else {
      if (current.size >= this.maxTrevosPermitidos()) return;
      current.add(trevo);
    }
    this.trevosChange.emit(Array.from(current).sort((a, b) => a - b));
  }

  onMesChange(event: Event): void {
    this.mesDaSorteChange.emit((event.target as HTMLSelectElement).value);
  }

  onTimeInput(event: Event): void {
    this.timeDoCoracaoChange.emit((event.target as HTMLInputElement).value);
  }

  onTextoLivreInput(event: Event): void {
    this.textoLivreChange.emit((event.target as HTMLInputElement).value);
  }
}
