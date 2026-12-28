import {
  Component,
  OnInit,
  inject,
  signal,
  computed,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgxCurrencyDirective } from 'ngx-currency';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { JogoFeService } from '../../../core/services/jogo-fe.service';
import {
  JogoFeAposta,
  JogoFeModalidade,
  JogoFeVolante,
  JOGO_FE_MODALIDADES,
  MODALIDADE_CONFIGS,
  ResultadoConferenciaVolante
} from '../../../core/models/jogo-fe.model';
import {
  calcularCustoEfetivo,
  conferirVolante,
  formatarDezena,
  getStatusAposta,
  validarResultado,
  validarVolante
} from '../../../core/utils/jogos-de-fe.utils';
import { NavigationHistoryService } from '../../../core/services/navigation-history.service';
import {
  formatarMoeda,
  parseFloatValor,
  formatarData,
  formatarDataHora
} from '../../../core/utils/formatacao.utils';
import { VolantePickerComponent } from '../components/volante-picker/volante-picker.component';

export interface VolanteComConferencia {
  volante: JogoFeVolante;
  conferencia: ResultadoConferenciaVolante | null;
}

@Component({
  selector: 'app-jogo-fe-detalhe',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    ReactiveFormsModule,
    NgxCurrencyDirective,
    ProgressSpinnerModule,
    VolantePickerComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './jogo-fe-detalhe.component.html'
})
export class JogoFeDetalheComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private jogoFeService = inject(JogoFeService);
  public navigationHistory = inject(NavigationHistoryService);

  readonly modalidades = JOGO_FE_MODALIDADES;
  readonly modalidadeConfigs = MODALIDADE_CONFIGS;
  readonly formatarData = formatarData;
  readonly formatarDataHora = formatarDataHora;
  readonly formatarDezena = formatarDezena;

  apostaId = signal<string | null>(null);
  aposta = signal<JogoFeAposta | null>(null);
  isLoading = signal<boolean>(true);
  isSaving = signal<boolean>(false);
  errorMessage = signal<string | null>(null);

  // Máscara de privacidade
  showValues = signal<boolean>(
    typeof localStorage !== 'undefined' ? localStorage.getItem('showValues') !== 'false' : true
  );

  // Modal de Volante
  isVolanteModalOpen = signal<boolean>(false);
  isEditVolanteMode = signal<boolean>(false);
  editingVolanteId = signal<string | null>(null);
  volanteError = signal<string | null>(null);
  volanteDezenas = signal<number[]>([]);
  volanteColunas = signal<number[][]>([[], [], [], [], [], [], []]);
  volanteTrevos = signal<number[]>([]);
  volanteMesDaSorte = signal<string>('');
  volanteTimeDoCoracao = signal<string>('');
  volanteTextoLivre = signal<string>('');
  formVolante!: FormGroup;

  // Modal de Resultado
  isResultadoModalOpen = signal<boolean>(false);
  resultadoError = signal<string | null>(null);
  resDezenas1 = signal<number[]>([]);
  resDezenas2 = signal<number[]>([]);
  resColunas = signal<number[][]>([[], [], [], [], [], [], []]);
  resTrevos = signal<number[]>([]);
  resMes = signal<string>('');
  resTime = signal<string>('');
  resTexto = signal<string>('');
  formResultado!: FormGroup;

  // Modal Editar Aposta
  isEditApostaModalOpen = signal<boolean>(false);
  editApostaError = signal<string | null>(null);
  selectedFile = signal<File | null>(null);
  previewUrl = signal<string | null>(null);
  formAposta!: FormGroup;

  // Computeds
  config = computed(() => {
    const a = this.aposta();
    return a ? MODALIDADE_CONFIGS[a.modalidade] : MODALIDADE_CONFIGS['Mega-Sena'];
  });

  status = computed(() => {
    const a = this.aposta();
    return a ? getStatusAposta(a) : 'Aguardando';
  });

  resultado = computed(() => this.aposta()?.resultado ?? null);

  custoEfetivo = computed(() => {
    const a = this.aposta();
    return a ? calcularCustoEfetivo(a) : 0;
  });

  valorPremio = computed(() => this.resultado()?.valorPremio ?? 0);

  saldoLiquido = computed(() => this.valorPremio() - this.custoEfetivo());

  volantesComConferencia = computed<VolanteComConferencia[]>(() => {
    const a = this.aposta();
    if (!a) return [];
    const list = a.volantes || [];
    return list.map(volante => ({
      volante,
      conferencia: conferirVolante(a.modalidade, volante, a.resultado)
    }));
  });

  ngOnInit(): void {
    this.initForms();

    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.apostaId.set(id);
        this.loadAposta(id);
      }
    });
  }

  private initForms(): void {
    this.formVolante = this.fb.group({
      valor: [null as number | null],
      observacao: ['', [Validators.maxLength(150)]]
    });

    this.formResultado = this.fb.group({
      valorPremio: [0, [Validators.required, Validators.min(0)]],
      premiadoManual: [false],
      conferidoEm: ['', [Validators.required]],
      observacao: ['', [Validators.maxLength(400)]]
    });

    this.formAposta = this.fb.group({
      nome: ['', [Validators.required, Validators.maxLength(100)]],
      modalidade: ['Mega-Sena' as JogoFeModalidade, [Validators.required]],
      numeroConcurso: ['', [Validators.maxLength(30)]],
      dataSorteio: [''],
      isBolao: [false],
      valorCota: [null as number | null],
      minhasCotas: [null as number | null, [Validators.min(1)]],
      totalCotas: [null as number | null, [Validators.min(1)]],
      descricao: ['', [Validators.maxLength(400)]]
    });
  }

  async loadAposta(id: string): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    try {
      const data = await this.jogoFeService.getApostaById(id);
      if (data) {
        this.aposta.set(data);
      } else {
        this.errorMessage.set('Aposta não encontrada.');
      }
    } catch (error) {
      console.error('Erro ao carregar aposta:', error);
      this.errorMessage.set('Erro ao carregar detalhes da aposta.');
    } finally {
      this.isLoading.set(false);
    }
  }

  // ---------- Gestão de Volantes ----------

  openAddVolanteModal(): void {
    this.isEditVolanteMode.set(false);
    this.editingVolanteId.set(null);
    this.volanteError.set(null);
    this.volanteDezenas.set([]);
    this.volanteColunas.set([[], [], [], [], [], [], []]);
    this.volanteTrevos.set([]);
    this.volanteMesDaSorte.set('');
    this.volanteTimeDoCoracao.set('');
    this.volanteTextoLivre.set('');
    this.formVolante.reset({ valor: null, observacao: '' });
    this.isVolanteModalOpen.set(true);
  }

  openEditVolanteModal(volante: JogoFeVolante): void {
    this.isEditVolanteMode.set(true);
    this.editingVolanteId.set(volante.id);
    this.volanteError.set(null);
    this.volanteDezenas.set([...(volante.dezenas || [])]);
    this.volanteColunas.set(
      volante.colunas && volante.colunas.length === 7
        ? volante.colunas.map(c => [...c])
        : [[], [], [], [], [], [], []]
    );
    this.volanteTrevos.set([...(volante.trevos || [])]);
    this.volanteMesDaSorte.set(volante.mesDaSorte || '');
    this.volanteTimeDoCoracao.set(volante.timeDoCoracao || '');
    this.volanteTextoLivre.set(volante.textoLivre || '');
    this.formVolante.reset({
      valor: volante.valor ?? null,
      observacao: volante.observacao || ''
    });
    this.isVolanteModalOpen.set(true);
  }

  closeVolanteModal(): void {
    this.isVolanteModalOpen.set(false);
    this.isEditVolanteMode.set(false);
    this.editingVolanteId.set(null);
    this.volanteError.set(null);
  }

  async onSaveVolante(): Promise<void> {
    const current = this.aposta();
    const id = this.apostaId();
    if (!current || !id) return;

    const cfg = MODALIDADE_CONFIGS[current.modalidade];
    const candidato = {
      dezenas: cfg.isSuperSete ? [] : [...this.volanteDezenas()].sort((a, b) => a - b),
      colunas: cfg.isSuperSete ? this.volanteColunas().map(c => [...c]) : undefined,
      trevos: cfg.hasTrevos ? [...this.volanteTrevos()].sort((a, b) => a - b) : undefined,
      mesDaSorte: cfg.hasMesDaSorte ? this.volanteMesDaSorte().trim() || undefined : undefined,
      timeDoCoracao: cfg.hasTimeDoCoracao ? this.volanteTimeDoCoracao().trim() || undefined : undefined,
      textoLivre: cfg.isLivre ? this.volanteTextoLivre().trim() || undefined : undefined
    };

    const validacao = validarVolante(current.modalidade, candidato);
    if (!validacao.valido) {
      this.volanteError.set(validacao.erro || 'Verifique os números informados.');
      return;
    }

    const raw = this.formVolante.getRawValue();
    const valorNum =
      raw.valor !== null && raw.valor !== undefined && String(raw.valor) !== ''
        ? typeof raw.valor === 'number'
          ? raw.valor
          : parseFloatValor(raw.valor)
        : null;

    const payload: Omit<JogoFeVolante, 'id' | 'criadoEm'> = {
      ...candidato,
      valor: valorNum,
      observacao: raw.observacao?.trim() || ''
    };

    this.isSaving.set(true);
    this.volanteError.set(null);
    try {
      if (this.isEditVolanteMode() && this.editingVolanteId()) {
        await this.jogoFeService.updateVolante(id, this.editingVolanteId()!, payload);
      } else {
        await this.jogoFeService.addVolante(id, payload);
      }
      this.closeVolanteModal();
      await this.loadAposta(id);
    } catch (error) {
      console.error('Erro ao salvar jogo:', error);
      this.volanteError.set('Não foi possível salvar o jogo. Tente novamente.');
    } finally {
      this.isSaving.set(false);
    }
  }

  async onDeleteVolante(volante: JogoFeVolante, index: number): Promise<void> {
    const id = this.apostaId();
    if (!id) return;

    if (confirm(`Deseja remover o Jogo #${index + 1}?`)) {
      this.isSaving.set(true);
      try {
        await this.jogoFeService.removeVolante(id, volante.id);
        await this.loadAposta(id);
      } catch (error) {
        console.error('Erro ao remover jogo:', error);
        this.errorMessage.set('Erro ao remover o jogo.');
      } finally {
        this.isSaving.set(false);
      }
    }
  }

  // ---------- Conferência de Resultado ----------

  toDateTimeLocal(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  openResultadoModal(): void {
    const current = this.aposta();
    if (!current) return;

    this.resultadoError.set(null);
    const existente = current.resultado;
    if (existente) {
      const data = new Date(existente.conferidoEm);
      this.resDezenas1.set([...(existente.dezenasSorteadas || [])]);
      this.resDezenas2.set([...(existente.dezenasSorteadas2 || [])]);
      this.resColunas.set(
        existente.colunasSorteadas && existente.colunasSorteadas.length === 7
          ? existente.colunasSorteadas.map(c => [...c])
          : [[], [], [], [], [], [], []]
      );
      this.resTrevos.set([...(existente.trevosSorteados || [])]);
      this.resMes.set(existente.mesSorteado || '');
      this.resTime.set(existente.timeSorteado || '');
      this.resTexto.set(existente.textoResultado || '');
      this.formResultado.reset({
        valorPremio: existente.valorPremio ?? 0,
        premiadoManual: !!existente.premiado,
        conferidoEm: this.toDateTimeLocal(isNaN(data.getTime()) ? new Date() : data),
        observacao: existente.observacao || ''
      });
    } else {
      this.resDezenas1.set([]);
      this.resDezenas2.set([]);
      this.resColunas.set([[], [], [], [], [], [], []]);
      this.resTrevos.set([]);
      this.resMes.set('');
      this.resTime.set('');
      this.resTexto.set('');
      this.formResultado.reset({
        valorPremio: 0,
        premiadoManual: false,
        conferidoEm: this.toDateTimeLocal(new Date()),
        observacao: ''
      });
    }

    this.isResultadoModalOpen.set(true);
  }

  closeResultadoModal(): void {
    this.isResultadoModalOpen.set(false);
    this.resultadoError.set(null);
  }

  async onSaveResultado(): Promise<void> {
    const current = this.aposta();
    const id = this.apostaId();
    if (!current || !id) return;

    if (this.formResultado.invalid) {
      this.formResultado.markAllAsTouched();
      return;
    }

    const raw = this.formResultado.getRawValue();
    const valorPremio =
      typeof raw.valorPremio === 'number' ? raw.valorPremio : parseFloatValor(raw.valorPremio);
    const data = new Date(raw.conferidoEm);
    if (isNaN(data.getTime())) {
      this.resultadoError.set('Informe uma data e horário válidos.');
      return;
    }

    const cfg = MODALIDADE_CONFIGS[current.modalidade];
    const dados = {
      dezenasSorteadas: cfg.isSuperSete ? [] : [...this.resDezenas1()].sort((a, b) => a - b),
      dezenasSorteadas2: cfg.hasSegundoSorteio
        ? [...this.resDezenas2()].sort((a, b) => a - b)
        : undefined,
      colunasSorteadas: cfg.isSuperSete ? this.resColunas().map(c => [...c]) : undefined,
      trevosSorteados: cfg.hasTrevos ? [...this.resTrevos()].sort((a, b) => a - b) : undefined,
      mesSorteado: cfg.hasMesDaSorte ? this.resMes().trim() || undefined : undefined,
      timeSorteado: cfg.hasTimeDoCoracao ? this.resTime().trim() || undefined : undefined,
      textoResultado: cfg.isLivre ? this.resTexto().trim() || undefined : undefined,
      valorPremio,
      premiado: valorPremio > 0 || (cfg.isLivre ? !!raw.premiadoManual : false),
      conferidoEm: data.toISOString(),
      observacao: raw.observacao?.trim() || ''
    };

    const validacao = validarResultado(current.modalidade, dados);
    if (!validacao.valido) {
      this.resultadoError.set(validacao.erro || 'Verifique os dados do resultado.');
      return;
    }

    this.isSaving.set(true);
    this.resultadoError.set(null);
    try {
      await this.jogoFeService.registrarResultado(id, dados);
      this.closeResultadoModal();
      await this.loadAposta(id);
    } catch (error) {
      console.error('Erro ao registrar resultado:', error);
      this.resultadoError.set('Não foi possível salvar o resultado. Tente novamente.');
    } finally {
      this.isSaving.set(false);
    }
  }

  async onDesfazerResultado(): Promise<void> {
    const id = this.apostaId();
    if (!id || !this.resultado()) return;

    if (!confirm('Deseja desfazer o resultado conferido? A aposta voltará ao status Aguardando.')) {
      return;
    }

    this.isSaving.set(true);
    try {
      await this.jogoFeService.desfazerResultado(id);
      await this.loadAposta(id);
    } catch (error) {
      console.error('Erro ao desfazer resultado:', error);
      this.errorMessage.set('Não foi possível desfazer o resultado.');
    } finally {
      this.isSaving.set(false);
    }
  }

  // ---------- Editar / Excluir Aposta ----------

  openEditApostaModal(): void {
    const current = this.aposta();
    if (!current) return;

    this.selectedFile.set(null);
    this.previewUrl.set(current.imagemUrl || null);
    this.editApostaError.set(null);
    this.formAposta.patchValue({
      nome: current.nome,
      modalidade: current.modalidade,
      numeroConcurso: current.numeroConcurso || '',
      dataSorteio: current.dataSorteio || '',
      isBolao: !!current.isBolao,
      valorCota: current.valorCota ?? null,
      minhasCotas: current.minhasCotas ?? null,
      totalCotas: current.totalCotas ?? null,
      descricao: current.descricao || ''
    });
    this.isEditApostaModalOpen.set(true);
  }

  closeEditApostaModal(): void {
    this.isEditApostaModalOpen.set(false);
    this.selectedFile.set(null);
    this.previewUrl.set(null);
    this.editApostaError.set(null);
  }

  onFileSelected(event: Event): void {
    const file = (event.target as HTMLInputElement)?.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.editApostaError.set('Selecione um arquivo de imagem válido (PNG, JPG, WebP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.editApostaError.set('A imagem deve ter no máximo 5MB.');
      return;
    }
    this.selectedFile.set(file);
    this.editApostaError.set(null);
    const reader = new FileReader();
    reader.onload = () => this.previewUrl.set(reader.result as string);
    reader.readAsDataURL(file);
  }

  async onSaveAposta(): Promise<void> {
    if (this.formAposta.invalid) {
      this.formAposta.markAllAsTouched();
      return;
    }

    const id = this.apostaId();
    const current = this.aposta();
    if (!id || !current) return;

    this.isSaving.set(true);
    this.editApostaError.set(null);
    try {
      const raw = this.formAposta.getRawValue();
      const isBolao = !!raw.isBolao;
      const valorCota =
        isBolao && raw.valorCota !== null && raw.valorCota !== undefined && String(raw.valorCota) !== ''
          ? typeof raw.valorCota === 'number'
            ? raw.valorCota
            : parseFloatValor(raw.valorCota)
          : null;

      await this.jogoFeService.updateAposta(
        id,
        {
          nome: raw.nome.trim(),
          modalidade: raw.modalidade as JogoFeModalidade,
          numeroConcurso: raw.numeroConcurso?.trim() || '',
          dataSorteio: raw.dataSorteio || '',
          isBolao,
          valorCota,
          minhasCotas: isBolao && raw.minhasCotas ? Number(raw.minhasCotas) : null,
          totalCotas: isBolao && raw.totalCotas ? Number(raw.totalCotas) : null,
          descricao: raw.descricao?.trim() || '',
          imagemUrl: this.previewUrl() ? current.imagemUrl || '' : '',
          imagemPath: this.previewUrl() ? current.imagemPath || '' : ''
        },
        this.selectedFile()
      );
      this.closeEditApostaModal();
      await this.loadAposta(id);
    } catch (error) {
      console.error('Erro ao atualizar aposta:', error);
      this.editApostaError.set('Erro ao atualizar aposta. Tente novamente.');
    } finally {
      this.isSaving.set(false);
    }
  }

  async onDeleteAposta(): Promise<void> {
    const current = this.aposta();
    const id = this.apostaId();
    if (!current || !id) return;

    if (confirm(`Tem certeza que deseja excluir "${current.nome}" e todos os jogos registrados?`)) {
      try {
        await this.jogoFeService.deleteAposta(id);
        this.router.navigate(['/jogos-de-fe']);
      } catch (error) {
        console.error('Erro ao excluir aposta:', error);
        this.errorMessage.set('Não foi possível excluir a aposta.');
      }
    }
  }

  isDezenaAcertada(num: number, conf: ResultadoConferenciaVolante | null): boolean {
    if (!conf) return false;
    return conf.dezenasAcertadas.has(num) || !!conf.dezenasAcertadas2?.has(num);
  }

  formatMoedaDisplay(valor: number | null | undefined): string {
    if (!this.showValues()) return '••••';
    if (valor == null) return 'R$ 0,00';
    return formatarMoeda(valor);
  }
}
