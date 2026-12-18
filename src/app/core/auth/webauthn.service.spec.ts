import { TestBed } from '@angular/core/testing';
import { Auth, signInWithCustomToken } from '@angular/fire/auth';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { startAuthentication } from '@simplewebauthn/browser';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { WebauthnService } from './webauthn.service';

vi.mock('@angular/fire/auth', () => ({
  Auth: vi.fn(),
  signInWithCustomToken: vi.fn(),
}));

vi.mock('@angular/fire/functions', () => ({
  Functions: vi.fn(),
  httpsCallable: vi.fn(),
}));

vi.mock('@simplewebauthn/browser', () => ({
  startRegistration: vi.fn(),
  startAuthentication: vi.fn(),
}));

describe('WebauthnService', () => {
  let service: WebauthnService;
  let callableMocks: Record<string, ReturnType<typeof vi.fn>>;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    callableMocks = {
      generateAuthenticationOptionsFn: vi.fn().mockResolvedValue({
        data: { challenge: 'challenge-123', allowCredentials: [], uid: 'uid-123' },
      }),
      verifyAuthenticationResponseFn: vi.fn().mockResolvedValue({
        data: { token: 'custom-jwt-token', uid: 'uid-123' },
      }),
    };

    vi.mocked(httpsCallable).mockImplementation((_fns, name: string) => {
      return callableMocks[name] as any;
    });

    vi.mocked(startAuthentication).mockResolvedValue({ id: 'cred-1' } as any);
    vi.mocked(signInWithCustomToken).mockResolvedValue({
      user: { uid: 'uid-123', email: 'user@test.com' },
    } as any);

    TestBed.configureTestingModule({
      providers: [
        WebauthnService,
        { provide: Auth, useValue: { currentUser: null } },
        { provide: Functions, useValue: {} },
      ],
    });

    service = TestBed.inject(WebauthnService);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('deve reutilizar o challenge pré-carregado (prefetch) sem chamar generateAuthenticationOptionsFn duas vezes', async () => {
    await service.prefetchAuthenticationOptions('user@test.com');
    expect(callableMocks['generateAuthenticationOptionsFn']).toHaveBeenCalledTimes(1);

    const cred = await service.authenticateWithPasskey('user@test.com');

    expect(callableMocks['generateAuthenticationOptionsFn']).toHaveBeenCalledTimes(1);
    expect(startAuthentication).toHaveBeenCalledWith({
      optionsJSON: { challenge: 'challenge-123', allowCredentials: [] },
    });
    expect(callableMocks['verifyAuthenticationResponseFn']).toHaveBeenCalledWith({
      email: 'user@test.com',
      uid: 'uid-123',
      response: { id: 'cred-1' },
    });
    expect(cred.user.uid).toBe('uid-123');
    expect(localStorage.getItem('biometricUid')).toBe('uid-123');
  });

  it('deve enviar o biometricUid salvo no localStorage ao buscar opções de autenticação', async () => {
    localStorage.setItem('biometricEmail', 'user@test.com');
    localStorage.setItem('biometricUid', 'cached-uid-999');

    await service.prefetchAuthenticationOptions('user@test.com');

    expect(callableMocks['generateAuthenticationOptionsFn']).toHaveBeenCalledWith({
      email: 'user@test.com',
      uid: 'cached-uid-999',
    });
  });
});
