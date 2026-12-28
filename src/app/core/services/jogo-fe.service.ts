import { Injectable, inject } from '@angular/core';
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
import { AuthService } from '../auth/auth.service';
import { JogoFeAposta, JogoFeResultado, JogoFeVolante } from '../models/jogo-fe.model';
import { calcularTotalVolantes } from '../utils/jogos-de-fe.utils';

function stripUndefined<T extends Record<string, any>>(obj: T): Partial<T> {
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      clean[key] = value;
    }
  }
  return clean as Partial<T>;
}

@Injectable({
  providedIn: 'root'
})
export class JogoFeService {
  private firestore = inject(Firestore);
  private storage = inject(Storage);
  private authService = inject(AuthService);

  async uploadImagem(uid: string, file: File): Promise<{ downloadUrl: string; storagePath: string }> {
    const timestamp = Date.now();
    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `users/${uid}/jogos-de-fe/${timestamp}_${cleanName}`;
    const storageRef = ref(this.storage, storagePath);
    const snapshot = await uploadBytes(storageRef, file, {
      cacheControl: 'public, max-age=2592000, immutable'
    });
    const downloadUrl = await getDownloadURL(snapshot.ref);
    return { downloadUrl, storagePath };
  }

  async deleteImagem(storagePathOrUrl: string): Promise<void> {
    if (!storagePathOrUrl) return;
    try {
      const fileRef = ref(this.storage, storagePathOrUrl);
      await deleteObject(fileRef);
    } catch (error) {
      console.warn('Erro ao deletar comprovante do Storage:', error);
    }
  }

  async getApostas(): Promise<JogoFeAposta[]> {
    const user = await this.authService.getCurrentUserAsync();
    if (!user) return [];

    const apostasRef = collection(this.firestore, `users/${user.uid}/jogosDeFe`);
    const q = query(apostasRef, orderBy('criadoEm', 'desc'));
    const querySnapshot = await getDocs(q);

    return querySnapshot.docs.map(docSnap => ({
      id: docSnap.id,
      ...docSnap.data()
    }) as JogoFeAposta);
  }

  async getApostaById(id: string): Promise<JogoFeAposta | null> {
    const user = await this.authService.getCurrentUserAsync();
    if (!user) return null;

    const docRef = doc(this.firestore, `users/${user.uid}/jogosDeFe`, id);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) return null;

    return {
      id: docSnap.id,
      ...docSnap.data()
    } as JogoFeAposta;
  }

  async addAposta(
    apostaData: Omit<JogoFeAposta, 'id' | 'criadoEm' | 'atualizadoEm' | 'volantes' | 'valorTotalVolantes' | 'resultado'>,
    file?: File | null
  ): Promise<string> {
    const user = await this.authService.getCurrentUserAsync();
    if (!user) throw new Error('Usuário não autenticado');

    let imagemUrl = apostaData.imagemUrl || '';
    let imagemPath = apostaData.imagemPath || '';

    if (file) {
      const uploadRes = await this.uploadImagem(user.uid, file);
      imagemUrl = uploadRes.downloadUrl;
      imagemPath = uploadRes.storagePath;
    }

    const dataToSave = {
      ...stripUndefined(apostaData),
      imagemUrl,
      imagemPath,
      volantes: [],
      valorTotalVolantes: 0,
      criadoEm: serverTimestamp(),
      atualizadoEm: serverTimestamp()
    };

    const apostasRef = collection(this.firestore, `users/${user.uid}/jogosDeFe`);
    const docRef = await addDoc(apostasRef, dataToSave);
    return docRef.id;
  }

  async updateAposta(id: string, apostaData: Partial<JogoFeAposta>, newFile?: File | null): Promise<void> {
    const user = await this.authService.getCurrentUserAsync();
    if (!user) throw new Error('Usuário não autenticado');

    const docRef = doc(this.firestore, `users/${user.uid}/jogosDeFe`, id);
    const updateData: Record<string, any> = {
      ...stripUndefined(apostaData),
      atualizadoEm: serverTimestamp()
    };
    delete updateData['id'];

    if (newFile) {
      if (apostaData.imagemPath) {
        await this.deleteImagem(apostaData.imagemPath);
      }
      const uploadRes = await this.uploadImagem(user.uid, newFile);
      updateData['imagemUrl'] = uploadRes.downloadUrl;
      updateData['imagemPath'] = uploadRes.storagePath;
    }

    await updateDoc(docRef, updateData);
  }

  async deleteAposta(id: string): Promise<void> {
    const user = await this.authService.getCurrentUserAsync();
    if (!user) throw new Error('Usuário não autenticado');

    const docRef = doc(this.firestore, `users/${user.uid}/jogosDeFe`, id);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      const data = docSnap.data() as JogoFeAposta;
      if (data.imagemPath) {
        await this.deleteImagem(data.imagemPath);
      }
    }

    await deleteDoc(docRef);
  }

  async addVolante(apostaId: string, volanteData: Omit<JogoFeVolante, 'id' | 'criadoEm'>): Promise<void> {
    const user = await this.authService.getCurrentUserAsync();
    if (!user) throw new Error('Usuário não autenticado');

    const docRef = doc(this.firestore, `users/${user.uid}/jogosDeFe`, apostaId);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) throw new Error('Aposta não encontrada');

    const aposta = docSnap.data() as JogoFeAposta;
    const volantes = [...(aposta.volantes || [])];

    const newVolante = stripUndefined({
      ...volanteData,
      id: typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `vol_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      criadoEm: new Date().toISOString()
    }) as JogoFeVolante;

    volantes.push(newVolante);
    const valorTotalVolantes = calcularTotalVolantes(volantes);

    await updateDoc(docRef, {
      volantes,
      valorTotalVolantes,
      atualizadoEm: serverTimestamp()
    });
  }

  async updateVolante(apostaId: string, volanteId: string, volanteData: Partial<JogoFeVolante>): Promise<void> {
    const user = await this.authService.getCurrentUserAsync();
    if (!user) throw new Error('Usuário não autenticado');

    const docRef = doc(this.firestore, `users/${user.uid}/jogosDeFe`, apostaId);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) throw new Error('Aposta não encontrada');

    const aposta = docSnap.data() as JogoFeAposta;
    const volantes = (aposta.volantes || []).map(v => {
      if (v.id === volanteId) {
        return stripUndefined({
          ...v,
          ...volanteData
        }) as JogoFeVolante;
      }
      return v;
    });

    const valorTotalVolantes = calcularTotalVolantes(volantes);

    await updateDoc(docRef, {
      volantes,
      valorTotalVolantes,
      atualizadoEm: serverTimestamp()
    });
  }

  async removeVolante(apostaId: string, volanteId: string): Promise<void> {
    const user = await this.authService.getCurrentUserAsync();
    if (!user) throw new Error('Usuário não autenticado');

    const docRef = doc(this.firestore, `users/${user.uid}/jogosDeFe`, apostaId);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) throw new Error('Aposta não encontrada');

    const aposta = docSnap.data() as JogoFeAposta;
    const volantes = (aposta.volantes || []).filter(v => v.id !== volanteId);
    const valorTotalVolantes = calcularTotalVolantes(volantes);

    await updateDoc(docRef, {
      volantes,
      valorTotalVolantes,
      atualizadoEm: serverTimestamp()
    });
  }

  async registrarResultado(
    apostaId: string,
    dados: Omit<JogoFeResultado, 'registradoEm'>
  ): Promise<JogoFeResultado> {
    const user = await this.authService.getCurrentUserAsync();
    if (!user) throw new Error('Usuário não autenticado');

    const valorPremio = Number(dados.valorPremio) || 0;
    const resultado = stripUndefined({
      ...dados,
      valorPremio,
      premiado: Boolean(dados.premiado || valorPremio > 0),
      observacao: dados.observacao?.trim() || '',
      registradoEm: new Date().toISOString()
    }) as JogoFeResultado;

    const docRef = doc(this.firestore, `users/${user.uid}/jogosDeFe`, apostaId);
    await updateDoc(docRef, {
      resultado,
      atualizadoEm: serverTimestamp()
    });
    return resultado;
  }

  async desfazerResultado(apostaId: string): Promise<void> {
    const user = await this.authService.getCurrentUserAsync();
    if (!user) throw new Error('Usuário não autenticado');

    const docRef = doc(this.firestore, `users/${user.uid}/jogosDeFe`, apostaId);
    await updateDoc(docRef, {
      resultado: deleteField(),
      atualizadoEm: serverTimestamp()
    });
  }
}
