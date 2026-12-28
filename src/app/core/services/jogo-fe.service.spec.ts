import { TestBed } from '@angular/core/testing';
import {
  Firestore,
  collection,
  addDoc,
  serverTimestamp,
  query,
  orderBy,
  getDocs,
  doc,
  deleteDoc,
  getDoc,
  updateDoc,
  deleteField
} from '@angular/fire/firestore';
import { Storage, ref, uploadBytes, getDownloadURL, deleteObject } from '@angular/fire/storage';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { JogoFeService } from './jogo-fe.service';
import { AuthService } from '../auth/auth.service';
import { JogoFeAposta } from '../models/jogo-fe.model';

vi.mock('@angular/fire/firestore', () => ({
  Firestore: vi.fn(),
  collection: vi.fn((_fs: any, path: string) => ({ path })),
  doc: vi.fn((_fs: any, path: string, id?: string) => ({ path: id ? `${path}/${id}` : path })),
  query: vi.fn((colRef: any, ...constraints: any[]) => ({ colRef, constraints })),
  orderBy: vi.fn((field: string, dir: string) => ({ field, dir })),
  getDocs: vi.fn(),
  getDoc: vi.fn(),
  addDoc: vi.fn(),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
  deleteField: vi.fn(() => 'DELETE_FIELD')
}));

vi.mock('@angular/fire/storage', () => ({
  Storage: vi.fn(),
  ref: vi.fn((_st: any, path: string) => ({ path })),
  uploadBytes: vi.fn(),
  getDownloadURL: vi.fn(),
  deleteObject: vi.fn()
}));

describe('JogoFeService', () => {
  let service: JogoFeService;

  const mockUser = { uid: 'user-123', email: 'teste@meu-cofrin.app.br' };

  const mockAuthService = {
    getCurrentUserAsync: vi.fn().mockResolvedValue(mockUser)
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthService.getCurrentUserAsync.mockResolvedValue(mockUser);
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    TestBed.configureTestingModule({
      providers: [
        JogoFeService,
        { provide: Firestore, useValue: {} },
        { provide: Storage, useValue: {} },
        { provide: AuthService, useValue: mockAuthService }
      ]
    });

    service = TestBed.inject(JogoFeService);
  });

  it('deve retornar lista vazia quando usuário não estiver autenticado em getApostas', async () => {
    mockAuthService.getCurrentUserAsync.mockResolvedValueOnce(null);
    const res = await service.getApostas();
    expect(res).toEqual([]);
    expect(getDocs).not.toHaveBeenCalled();
  });

  it('deve consultar users/{uid}/jogosDeFe ordenado por criadoEm desc', async () => {
    vi.mocked(getDocs).mockResolvedValueOnce({
      docs: [
        { id: 'a1', data: () => ({ nome: 'Mega da Virada', modalidade: 'Mega-Sena' }) }
      ]
    } as any);

    const apostas = await service.getApostas();

    expect(collection).toHaveBeenCalledWith(expect.anything(), 'users/user-123/jogosDeFe');
    expect(orderBy).toHaveBeenCalledWith('criadoEm', 'desc');
    expect(apostas).toEqual([{ id: 'a1', nome: 'Mega da Virada', modalidade: 'Mega-Sena' }]);
  });

  it('deve retornar null em getApostaById quando documento não existir', async () => {
    vi.mocked(getDoc).mockResolvedValueOnce({ exists: () => false } as any);
    expect(await service.getApostaById('inexistente')).toBeNull();
  });

  it('deve criar aposta no Firestore com volantes vazios e upload opcional de comprovante', async () => {
    vi.mocked(uploadBytes).mockResolvedValueOnce({ ref: { path: 'uploaded-ref' } } as any);
    vi.mocked(getDownloadURL).mockResolvedValueOnce('https://storage/comprovante.png');
    vi.mocked(addDoc).mockResolvedValueOnce({ id: 'nova-aposta-1' } as any);

    const fakeFile = new File(['abc'], 'bilhete mega.png', { type: 'image/png' });
    const id = await service.addAposta(
      { nome: 'Mega 2810', modalidade: 'Mega-Sena', numeroConcurso: '2810', isBolao: true, valorCota: 25 },
      fakeFile
    );

    expect(id).toBe('nova-aposta-1');
    expect(ref).toHaveBeenCalledWith(expect.anything(), expect.stringMatching(/^users\/user-123\/jogos-de-fe\/\d+_bilhete_mega\.png$/));
    expect(addDoc).toHaveBeenCalledWith(
      { path: 'users/user-123/jogosDeFe' },
      expect.objectContaining({
        nome: 'Mega 2810',
        modalidade: 'Mega-Sena',
        isBolao: true,
        valorCota: 25,
        imagemUrl: 'https://storage/comprovante.png',
        volantes: [],
        valorTotalVolantes: 0,
        criadoEm: 'SERVER_TS',
        atualizadoEm: 'SERVER_TS'
      })
    );
  });

  it('deve substituir imagem antiga no Storage ao atualizar aposta com novo arquivo', async () => {
    vi.mocked(deleteObject).mockResolvedValueOnce(undefined);
    vi.mocked(uploadBytes).mockResolvedValueOnce({ ref: { path: 'new-ref' } } as any);
    vi.mocked(getDownloadURL).mockResolvedValueOnce('https://storage/novo.png');
    vi.mocked(updateDoc).mockResolvedValueOnce(undefined);

    const newFile = new File(['xyz'], 'novo.png', { type: 'image/png' });
    await service.updateAposta(
      'a1',
      { nome: 'Mega Atualizada', imagemPath: 'users/user-123/jogos-de-fe/antigo.png' },
      newFile
    );

    expect(deleteObject).toHaveBeenCalled();
    expect(updateDoc).toHaveBeenCalledWith(
      { path: 'users/user-123/jogosDeFe/a1' },
      expect.objectContaining({
        nome: 'Mega Atualizada',
        imagemUrl: 'https://storage/novo.png',
        atualizadoEm: 'SERVER_TS'
      })
    );
  });

  it('deve excluir documento mesmo quando exclusão do comprovante no Storage falhar', async () => {
    vi.mocked(getDoc).mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ imagemPath: 'users/user-123/jogos-de-fe/comprovante.jpg' })
    } as any);
    vi.mocked(deleteObject).mockRejectedValueOnce(new Error('not-found'));
    vi.mocked(deleteDoc).mockResolvedValueOnce(undefined);

    await service.deleteAposta('a1');

    expect(deleteObject).toHaveBeenCalled();
    expect(deleteDoc).toHaveBeenCalledWith({ path: 'users/user-123/jogosDeFe/a1' });
  });

  it('deve adicionar volante com ID único e recalcular valorTotalVolantes', async () => {
    const existing: JogoFeAposta = {
      id: 'a1',
      nome: 'Mega',
      modalidade: 'Mega-Sena',
      volantes: [{ id: 'v1', dezenas: [1, 2, 3, 4, 5, 6], valor: 5 }]
    };
    vi.mocked(getDoc).mockResolvedValueOnce({ exists: () => true, data: () => existing } as any);
    vi.mocked(updateDoc).mockResolvedValueOnce(undefined);

    await service.addVolante('a1', {
      dezenas: [10, 20, 30, 40, 50, 60],
      valor: 35,
      observacao: '7 dezenas'
    });

    expect(updateDoc).toHaveBeenCalledWith(
      { path: 'users/user-123/jogosDeFe/a1' },
      expect.objectContaining({
        valorTotalVolantes: 40,
        atualizadoEm: 'SERVER_TS'
      })
    );
    const payload = vi.mocked(updateDoc).mock.calls[0][1] as any;
    expect(payload.volantes).toHaveLength(2);
    expect(payload.volantes[1].id).toBeTruthy();
    expect(payload.volantes[1].dezenas).toEqual([10, 20, 30, 40, 50, 60]);
  });

  it('deve editar volante existente e recalcular valorTotalVolantes', async () => {
    const existing: JogoFeAposta = {
      id: 'a1',
      nome: 'Mega',
      modalidade: 'Mega-Sena',
      volantes: [
        { id: 'v1', dezenas: [1, 2, 3, 4, 5, 6], valor: 5 },
        { id: 'v2', dezenas: [10, 20, 30, 40, 50, 60], valor: 5 }
      ]
    };
    vi.mocked(getDoc).mockResolvedValueOnce({ exists: () => true, data: () => existing } as any);
    vi.mocked(updateDoc).mockResolvedValueOnce(undefined);

    await service.updateVolante('a1', 'v2', { valor: 20, dezenas: [11, 21, 31, 41, 51, 60] });

    const payload = vi.mocked(updateDoc).mock.calls[0][1] as any;
    expect(payload.valorTotalVolantes).toBe(25);
    expect(payload.volantes[1].dezenas).toEqual([11, 21, 31, 41, 51, 60]);
  });

  it('deve remover volante e recalcular valorTotalVolantes', async () => {
    const existing: JogoFeAposta = {
      id: 'a1',
      nome: 'Mega',
      modalidade: 'Mega-Sena',
      volantes: [
        { id: 'v1', dezenas: [1, 2, 3, 4, 5, 6], valor: 5 },
        { id: 'v2', dezenas: [10, 20, 30, 40, 50, 60], valor: 15 }
      ]
    };
    vi.mocked(getDoc).mockResolvedValueOnce({ exists: () => true, data: () => existing } as any);
    vi.mocked(updateDoc).mockResolvedValueOnce(undefined);

    await service.removeVolante('a1', 'v1');

    const payload = vi.mocked(updateDoc).mock.calls[0][1] as any;
    expect(payload.volantes).toHaveLength(1);
    expect(payload.volantes[0].id).toBe('v2');
    expect(payload.valorTotalVolantes).toBe(15);
  });

  it('deve registrar resultado marcando premiado=true quando valorPremio > 0 e desfazer com deleteField()', async () => {
    vi.mocked(updateDoc).mockResolvedValue(undefined);

    const res = await service.registrarResultado('a1', {
      dezenasSorteadas: [4, 12, 23, 35, 48, 59],
      valorPremio: 850.5,
      premiado: false,
      conferidoEm: '2026-12-28T21:00:00.000Z',
      observacao: '  Quadra!  '
    });

    expect(res.premiado).toBe(true);
    expect(res.observacao).toBe('Quadra!');
    expect(res.registradoEm).toBeTruthy();
    expect(updateDoc).toHaveBeenCalledWith(
      { path: 'users/user-123/jogosDeFe/a1' },
      expect.objectContaining({
        resultado: expect.objectContaining({ valorPremio: 850.5, premiado: true }),
        atualizadoEm: 'SERVER_TS'
      })
    );

    await service.desfazerResultado('a1');
    expect(deleteField).toHaveBeenCalled();
    expect(updateDoc).toHaveBeenLastCalledWith(
      { path: 'users/user-123/jogosDeFe/a1' },
      { resultado: 'DELETE_FIELD', atualizadoEm: 'SERVER_TS' }
    );
  });

  it('deve exigir usuário autenticado nas operações de escrita', async () => {
    mockAuthService.getCurrentUserAsync.mockResolvedValueOnce(null);
    await expect(service.addAposta({ nome: 'X', modalidade: 'Mega-Sena' })).rejects.toThrow('Usuário não autenticado');

    mockAuthService.getCurrentUserAsync.mockResolvedValueOnce(null);
    await expect(service.addVolante('a1', { dezenas: [1, 2, 3, 4, 5, 6] })).rejects.toThrow('Usuário não autenticado');

    mockAuthService.getCurrentUserAsync.mockResolvedValueOnce(null);
    await expect(
      service.registrarResultado('a1', {
        dezenasSorteadas: [1, 2, 3, 4, 5, 6],
        valorPremio: 0,
        premiado: false,
        conferidoEm: '2026-12-28T21:00:00.000Z'
      })
    ).rejects.toThrow('Usuário não autenticado');

    mockAuthService.getCurrentUserAsync.mockResolvedValueOnce(null);
    await expect(service.desfazerResultado('a1')).rejects.toThrow('Usuário não autenticado');
  });
});
