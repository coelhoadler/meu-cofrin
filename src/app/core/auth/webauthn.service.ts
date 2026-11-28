import { Injectable, inject } from '@angular/core';
import { Auth, UserCredential, signInWithCustomToken } from '@angular/fire/auth';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { startRegistration, startAuthentication } from '@simplewebauthn/browser';

interface PrefetchedAuthChallenge {
  email: string;
  timestamp: number;
  promise: Promise<{ options: any; uid?: string }>;
}

@Injectable({
  providedIn: 'root'
})
export class WebauthnService {
  private auth = inject(Auth);
  private functions = inject(Functions);

  private prefetchedChallenge: PrefetchedAuthChallenge | null = null;
  private readonly PREFETCH_TTL_MS = 2 * 60 * 1000; // 2 minutos

  private getStoredUidForEmail(normalizedEmail: string): string | undefined {
    if (typeof localStorage === 'undefined') return undefined;
    const storedEmail = (
      localStorage.getItem('biometricEmail') ||
      localStorage.getItem('lastLoggedEmail') ||
      ''
    ).trim().toLowerCase();
    const storedUid = localStorage.getItem('biometricUid') || undefined;
    return storedEmail === normalizedEmail ? storedUid : undefined;
  }

  private saveStoredBiometricIdentity(email: string, uid?: string) {
    if (typeof localStorage === 'undefined') return;
    if (email) {
      localStorage.setItem('biometricEmail', email);
    }
    if (uid) {
      localStorage.setItem('biometricUid', uid);
    }
  }

  prefetchAuthenticationOptions(email: string): Promise<{ options: any; uid?: string }> {
    const normalizedEmail = email.trim().toLowerCase();
    const now = Date.now();

    if (
      this.prefetchedChallenge &&
      this.prefetchedChallenge.email === normalizedEmail &&
      now - this.prefetchedChallenge.timestamp < this.PREFETCH_TTL_MS
    ) {
      return this.prefetchedChallenge.promise;
    }

    const cachedUid = this.getStoredUidForEmail(normalizedEmail);
    const generateAuthenticationOptionsFn = httpsCallable<any, any>(
      this.functions,
      'generateAuthenticationOptionsFn'
    );

    const promise = generateAuthenticationOptionsFn({
      email: email.trim(),
      ...(cachedUid ? { uid: cachedUid } : {}),
    })
      .then((optionsResp) => {
        const { uid, ...options } = optionsResp.data || {};
        const resolvedUid = uid || cachedUid;
        if (resolvedUid) {
          this.saveStoredBiometricIdentity(email.trim(), resolvedUid);
        }
        return { options, uid: resolvedUid };
      })
      .catch((err) => {
        if (this.prefetchedChallenge?.email === normalizedEmail) {
          this.prefetchedChallenge = null;
        }
        throw err;
      });

    this.prefetchedChallenge = {
      email: normalizedEmail,
      timestamp: now,
      promise,
    };

    return promise;
  }

  clearPrefetchedOptions() {
    this.prefetchedChallenge = null;
  }

  async registerPasskey() {
    // 1. Get registration options from server
    const generateRegistrationOptionsFn = httpsCallable<any, any>(this.functions, 'generateRegistrationOptionsFn');
    const optionsResp = await generateRegistrationOptionsFn();
    const { uid: optionsUid, ...options } = optionsResp.data || {};

    // 2. Pass options to browser WebAuthn API
    let attResp;
    try {
      attResp = await startRegistration({ optionsJSON: options });
    } catch (error: any) {
      if (error.name === 'InvalidStateError') {
        throw new Error('Você já registrou uma biometria neste dispositivo.');
      }
      if (error.name === 'NotAllowedError') {
        throw new Error('Operação cancelada ou não permitida pelo dispositivo.');
      }
      throw error;
    }

    // 3. Send response back to server for verification
    const verifyRegistrationResponseFn = httpsCallable<any, any>(this.functions, 'verifyRegistrationResponseFn');
    const verificationResp = await verifyRegistrationResponseFn({ response: attResp });

    if (verificationResp.data && verificationResp.data.success) {
      const currentUser = this.auth.currentUser;
      const uid = verificationResp.data.uid || optionsUid || currentUser?.uid;
      if (currentUser?.email || uid) {
        this.saveStoredBiometricIdentity(currentUser?.email || '', uid);
      }
      return true;
    } else {
      throw new Error('Falha ao verificar o registro biométrico.');
    }
  }

  async authenticateWithPasskey(email: string): Promise < UserCredential > {
      // 1. Consome opções pré-carregadas (ou busca agora caso ainda não existam)
      const authChallengePromise = this.prefetchAuthenticationOptions(email);
      this.prefetchedChallenge = null;
      const { options, uid } = await authChallengePromise;

      // 2. Pass options to browser WebAuthn API
      let asseResp;
      try {
        asseResp = await startAuthentication({ optionsJSON: options });
      } catch(error: any) {
        // Pré-carrega um novo challenge em background caso o usuário tente novamente
        this.prefetchAuthenticationOptions(email).catch(() => { });
        if (error.name === 'NotAllowedError') {
          throw new Error('Operação cancelada ou não permitida pelo dispositivo.');
        }
        throw error;
      }

    // 3. Send response back to server for verification
    const verifyAuthenticationResponseFn = httpsCallable<any, any>(this.functions, 'verifyAuthenticationResponseFn');
      const verificationResp = await verifyAuthenticationResponseFn({
        email,
        ...(uid ? { uid } : {}),
        response: asseResp,
      });

      if(verificationResp.data && verificationResp.data.token) {
      // 4. Sign in to Firebase with Custom Token
      const userCredential = await signInWithCustomToken(this.auth, verificationResp.data.token);
      this.saveStoredBiometricIdentity(email, userCredential.user?.uid || verificationResp.data.uid || uid);
      return userCredential;
    } else {
      throw new Error('Falha ao verificar a autenticação biométrica.');
    }
  }
}
