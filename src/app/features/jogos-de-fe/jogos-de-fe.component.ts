import {
  Component,
  inject,
  signal,
  computed,
  OnInit,
  ChangeDetectionStrategy,
  ViewChild,
  ElementRef
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { NgxCurrencyDirective } from 'ngx-currency';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { JogoFeService } from '../../core/services/jogo-fe.service';
import {
  JogoFeAposta,
  JogoFeModalidade,
  JogoFeStatusFiltro,
  JOGO_FE_MODALIDADES,
  MODALIDADE_CONFIGS
} from '../../core/models/jogo-fe.model';
import {
  calcularCustoEfetivo,
  calcularResumoFinanceiro,
  getStatusAposta
} from '../../core/utils/jogos-de-fe.utils';
import { NavigationHistoryService } from '../../core/services/navigation-history.service';
import { formatarMoeda, formatarData, parseFloatValor } from '../../core/utils/formatacao.utils';

@Component({
  selector: 'app-jogos-de-fe',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule, RouterLink, NgxCurrencyDirective, ProgressSpinnerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './jogos-de-fe.component.html'
})
export class JogosDeFeComponent implements OnInit {
  private fb = inject(FormBuilder);
  private jogoFeService = inject(JogoFeService);
  private router = inject(Router);
  public navigationHistory = inject(NavigationHistoryService);

  readonly modalidades: JogoFeModalidade[] = JOGO_FE_MODALIDADES;
  readonly modalidadeConfigs = MODALIDADE_CONFIGS;
  readonly formatarData = formatarData;
  readonly calcularCustoEfetivo = calcularCustoEfetivo;
  readonly getStatusAposta = getStatusAposta;

  apostas = signal<JogoFeAposta[]>([]);
  isLoading = signal<boolean>(true);
  isSaving = signal<boolean>(false);
  errorMessage = signal<string | null>(null);
  loadError = signal<string | null>(null);

  // Filtros
  filtroTexto = signal<string>('');
  filtroModalidade = signal<string>('Todas');
  filtroStatus = signal<JogoFeStatusFiltro>('Todos');
  readonly statusOpcoes: { valor: JogoFeStatusFiltro; icone: string }[] = [
    { valor: 'Todos', icone: 'list' },
    { valor: 'Aguardando', icone: 'hourglass_empty' },
    { valor: 'Premiados', icone: 'emoji_events' },
    { valor: 'Não premiados', icone: 'cancel' }
  ];

  // Máscara de privacidade (respeita localStorage 'showValues')
  showValues = signal<boolean>(
    typeof localStorage !== 'undefined' ? localStorage.getItem('showValues') !== 'false' : true
  );

  // Modal Criar / Editar Aposta
  isModalOpen = signal<boolean>(false);
  isEditMode = signal<boolean>(false);
  editId = signal<string | null>(null);

  // Comprovante / Imagem
  selectedFile = signal<File | null>(null);
  previewUrl = signal<string | null>(null);
  currentImageUrl = signal<string | null>(null);
  currentImagePath = signal<string | null>(null);

  @ViewChild('apostaNomeInput') apostaNomeInput!: ElementRef<HTMLInputElement>;

  apostaForm = this.fb.group({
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

  apostasFiltradas = computed(() => {
    const texto = this.filtroTexto().toLowerCase().trim();
    const mod = this.filtroModalidade();
    const statusFiltro = this.filtroStatus();

    return this.apostas().filter(aposta => {
      const matchTexto =
        !texto ||
        aposta.nome.toLowerCase().includes(texto) ||
        (aposta.descricao && aposta.descricao.toLowerCase().includes(texto)) ||
        (aposta.numeroConcurso && aposta.numeroConcurso.toLowerCase().includes(texto));

      const matchMod = mod === 'Todas' || aposta.modalidade === mod;

      const status = getStatusAposta(aposta);
      const matchStatus =
        statusFiltro === 'Todos' ||
        (statusFiltro === 'Aguardando' && status === 'Aguardando') ||
        (statusFiltro === 'Premiados' && status === 'Premiado') ||
        (statusFiltro === 'Não premiados' && status === 'Não premiado');

      return matchTexto && matchMod && matchStatus;
    });
  });

  totalApostas = computed(() => this.apostas().length);
  totalFiltradas = computed(() => this.apostasFiltradas().length);
  totalAguardando = computed(
    () => this.apostas().filter(a => getStatusAposta(a) === 'Aguardando').length
  );
  totalPremiados = computed(
    () => this.apostas().filter(a => getStatusAposta(a) === 'Premiado').length
  );
  hasFiltrosAtivos = computed(
    () =>
      !!this.filtroTexto() ||
      this.filtroModalidade() !== 'Todas' ||
      this.filtroStatus() !== 'Todos'
  );

  resumoFinanceiro = computed(() => calcularResumoFinanceiro(this.apostasFiltradas()));

  ngOnInit(): void {
    this.loadApostas();
  }

  async loadApostas(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      const data = await this.jogoFeService.getApostas();
      this.apostas.set(data);
    } catch (error) {
      console.error('Erro ao carregar apostas:', error);
      this.loadError.set('Não foi possível carregar seus jogos de fé.');
    } finally {
      this.isLoading.set(false);
    }
  }

  onSearchChange(event: Event): void {
    this.filtroTexto.set((event.target as HTMLInputElement).value);
  }

  setModalidade(mod: string): void {
    this.filtroModalidade.set(mod);
  }

  setStatus(status: JogoFeStatusFiltro): void {
    this.filtroStatus.set(status);
  }

  limparFiltros(): void {
    this.filtroTexto.set('');
    this.filtroModalidade.set('Todas');
    this.filtroStatus.set('Todos');
  }

  openNewModal(): void {
    this.isEditMode.set(false);
    this.editId.set(null);
    this.selectedFile.set(null);
    this.previewUrl.set(null);
    this.currentImageUrl.set(null);
    this.currentImagePath.set(null);
    this.errorMessage.set(null);
    this.apostaForm.reset({
      nome: '',
      modalidade: 'Mega-Sena',
      numeroConcurso: '',
      dataSorteio: '',
      isBolao: false,
      valorCota: null,
      minhasCotas: null,
      totalCotas: null,
      descricao: ''
    });
    this.isModalOpen.set(true);
    this.focusNomeInput();
  }

  openEditModal(aposta: JogoFeAposta, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.isEditMode.set(true);
    this.editId.set(aposta.id || null);
    this.selectedFile.set(null);
    this.currentImageUrl.set(aposta.imagemUrl || null);
    this.currentImagePath.set(aposta.imagemPath || null);
    this.previewUrl.set(aposta.imagemUrl || null);
    this.errorMessage.set(null);

    this.apostaForm.patchValue({
      nome: aposta.nome,
      modalidade: aposta.modalidade,
      numeroConcurso: aposta.numeroConcurso || '',
      dataSorteio: aposta.dataSorteio || '',
      isBolao: !!aposta.isBolao,
      valorCota: aposta.valorCota ?? null,
      minhasCotas: aposta.minhasCotas ?? null,
      totalCotas: aposta.totalCotas ?? null,
      descricao: aposta.descricao || ''
    });

    this.isModalOpen.set(true);
    this.focusNomeInput();
  }

  closeModal(): void {
    this.isModalOpen.set(false);
    this.isEditMode.set(false);
    this.editId.set(null);
    this.selectedFile.set(null);
    this.previewUrl.set(null);
    this.currentImageUrl.set(null);
    this.currentImagePath.set(null);
    this.errorMessage.set(null);
    this.apostaForm.reset();
  }

  private focusNomeInput(): void {
    setTimeout(() => {
      this.apostaNomeInput?.nativeElement?.focus();
    });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.errorMessage.set('Selecione um arquivo de imagem válido (PNG, JPG, WebP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.errorMessage.set('A imagem deve ter no máximo 5MB.');
      return;
    }

    this.selectedFile.set(file);
    this.errorMessage.set(null);
    const reader = new FileReader();
    reader.onload = () => {
      this.previewUrl.set(reader.result as string);
    };
    reader.readAsDataURL(file);
  }

  removeImage(): void {
    this.selectedFile.set(null);
    this.previewUrl.set(null);
    this.currentImageUrl.set(null);
  }

  async onSubmit(): Promise<void> {
    if (this.apostaForm.invalid) {
      this.apostaForm.markAllAsTouched();
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);

    try {
      const formVal = this.apostaForm.getRawValue();
      const isBolao = !!formVal.isBolao;
      const rawCota = formVal.valorCota;
      const valorCota =
        isBolao && rawCota !== null && rawCota !== undefined && String(rawCota) !== ''
          ? typeof rawCota === 'number'
            ? rawCota
            : parseFloatValor(rawCota)
          : null;

      const payload: Omit<
        JogoFeAposta,
        'id' | 'criadoEm' | 'atualizadoEm' | 'volantes' | 'valorTotalVolantes' | 'resultado'
      > = {
        nome: formVal.nome!.trim(),
        modalidade: formVal.modalidade as JogoFeModalidade,
        numeroConcurso: formVal.numeroConcurso?.trim() || '',
        dataSorteio: formVal.dataSorteio || '',
        isBolao,
        valorCota,
        minhasCotas: isBolao && formVal.minhasCotas ? Number(formVal.minhasCotas) : null,
        totalCotas: isBolao && formVal.totalCotas ? Number(formVal.totalCotas) : null,
        descricao: formVal.descricao?.trim() || '',
        imagemUrl: this.currentImageUrl() || '',
        imagemPath: this.currentImagePath() || ''
      };

      if (this.isEditMode() && this.editId()) {
        await this.jogoFeService.updateAposta(this.editId()!, payload, this.selectedFile());
      } else {
        await this.jogoFeService.addAposta(payload, this.selectedFile());
      }

      this.closeModal();
      await this.loadApostas();
    } catch (error) {
      console.error('Erro ao salvar aposta:', error);
      this.errorMessage.set('Erro ao salvar a aposta. Tente novamente.');
    } finally {
      this.isSaving.set(false);
    }
  }

  async deleteAposta(aposta: JogoFeAposta, event: Event): Promise<void> {
    event.stopPropagation();
    if (!aposta.id) return;

    if (confirm(`Tem certeza que deseja excluir a aposta "${aposta.nome}"?`)) {
      try {
        await this.jogoFeService.deleteAposta(aposta.id);
        await this.loadApostas();
      } catch (error) {
        console.error('Erro ao excluir aposta:', error);
        this.loadError.set('Erro ao excluir a aposta. Tente novamente.');
      }
    }
  }

  goToDetalhes(aposta: JogoFeAposta): void {
    if (aposta.id) {
      this.router.navigate(['/jogos-de-fe', aposta.id]);
    }
  }

  formatMoedaDisplay(valor: number | null | undefined): string {
    if (!this.showValues()) return '••••';
    if (valor == null) return 'R$ 0,00';
    return formatarMoeda(valor);
  }
}
