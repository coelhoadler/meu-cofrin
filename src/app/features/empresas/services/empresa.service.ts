import { Injectable, inject } from '@angular/core';
import { Firestore, doc, getDoc } from '@angular/fire/firestore';

@Injectable({
  providedIn: 'root'
})
export class EmpresaService {
  private firestore = inject(Firestore);
  private empresaCache = new Map<string, Promise<boolean>>();

  async isEmpresaAccount(uid: string): Promise<boolean> {
      if (!uid) return false;

      const cached = this.empresaCache.get(uid);
      if (cached) {
        return cached;
      }

      const checkPromise = (async () => {
        try {
          const companyDoc = await getDoc(doc(this.firestore, `companies/${uid}`));
          return companyDoc.exists();
        } catch (e) {
          this.empresaCache.delete(uid);
          console.error('Erro ao verificar se conta é de empresa no Firestore:', e);
          return false;
        }
      })();

      this.empresaCache.set(uid, checkPromise);
      return checkPromise;
    }

    invalidateCache(uid ?: string): void {
      if(uid) {
        this.empresaCache.delete(uid);
      } else {
        this.empresaCache.clear();
      }
    }
  }
