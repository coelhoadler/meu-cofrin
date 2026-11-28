import {
  Component,
  inject,
  signal,
  ViewChild,
  ElementRef,
  OnInit,
  ChangeDetectionStrategy,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { WebauthnService } from '../../core/auth/webauthn.service';
import { CommonModule } from '@angular/common';
import { InputTextModule } from 'primeng/inputtext';
import * as packageJson from '../../../../package.json';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule, InputTextModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './login.component.html',
})
export class LoginComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private webauthnService = inject(WebauthnService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  loginForm = this.fb.group({
    nome: [''],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  isLoading = signal(false);
  errorMessage = signal<string | null>(null);
  isLoginMode = signal(true);
  loginStep = signal<1 | 2>(1);
  showPassword = signal(false);
  hasBiometricsConfigured = signal(typeof localStorage !== 'undefined' && localStorage.getItem('biometricsEnabled') === 'true');
  version = signal(packageJson.version);

  @ViewChild('nomeInput') nomeInput?: ElementRef<HTMLInputElement>;
  @ViewChild('emailInput') emailInput?: ElementRef<HTMLInputElement>;

  ngOnInit(): void {
    if (typeof localStorage !== 'undefined') {
      const lastEmail = localStorage.getItem('lastLoggedEmail');
      if (lastEmail) {
        this.loginForm.patchValue({ email: lastEmail });
        this.loginStep.set(2);
      }

      const biometricEmail = lastEmail || localStorage.getItem('biometricEmail');
      if (this.hasBiometricsConfigured() && biometricEmail) {
        this.webauthnService.prefetchAuthenticationOptions?.(biometricEmail)?.catch(() => { });
      }
    }
    setTimeout(() => {
      if (this.loginStep() === 1) {
        this.emailInput?.nativeElement.focus();
      }
    }, 0);
  }

  toggleMode(mode: 'login' | 'signup') {
    this.isLoginMode.set(mode === 'login');
    this.loginStep.set(1);
    this.errorMessage.set(null);
    this.loginForm.reset();
    this.showPassword.set(false);

    setTimeout(() => {
      if (mode === 'signup') {
        this.nomeInput?.nativeElement.focus();
      } else {
        this.emailInput?.nativeElement.focus();
      }
    }, 0);
  }

  togglePasswordVisibility() {
    this.showPassword.update((v) => !v);
  }

  switchAccount() {
    this.loginStep.set(1);
    this.loginForm.patchValue({ email: '', password: '' });
    this.errorMessage.set(null);
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('lastLoggedEmail');
    }
    setTimeout(() => {
      this.emailInput?.nativeElement.focus();
    }, 0);
  }

  async onSubmit() {
    if (this.isLoginMode() && this.loginStep() === 1) {
      if (this.loginForm.get('email')?.invalid) {
        this.loginForm.get('email')?.markAsTouched();
        return;
      }
      this.loginStep.set(2);
      const typedEmail = this.loginForm.get('email')?.value;
      if (this.hasBiometricsConfigured() && typedEmail) {
        this.webauthnService.prefetchAuthenticationOptions?.(typedEmail)?.catch(() => { });
      }
      setTimeout(() => {
        document.getElementById('password')?.focus();
      }, 0);
      return;
    }

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    const { email, password, nome } = this.loginForm.value;

    try {
      if (this.isLoginMode()) {
        const userCredential = await this.authService.login(email!, password!);

        // Bloqueia acesso de contas corporativas na rota de login pessoal
        const isEmpresa = await this.authService.isEmpresaAccount(userCredential.user.uid);
        if (isEmpresa) {
          await this.authService.logout();
          this.errorMessage.set(
            'Esta conta é corporativa. Para acessá-la, utilize o login Meu Cofrin Empresas em /empresas/login.'
          );
          this.isLoading.set(false);
          return;
        }
      } else {
        await this.authService.signup(email!, password!, nome);
      }

      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('lastLoggedEmail', email!);
      }

      const returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/dashboard';
      this.router.navigateByUrl(returnUrl);
    } catch (error: any) {
      const message = this.isLoginMode()
        ? 'Falha no login. Verifique suas credenciais.'
        : 'Falha ao criar conta. O e-mail pode já estar em uso.';
      this.errorMessage.set(message);
      console.error(error);
    } finally {
      this.isLoading.set(false);
    }
  }

  async loginWithBiometrics() {
    this.errorMessage.set(null);
    const email = this.loginForm.get('email')?.value || localStorage.getItem('biometricEmail') || localStorage.getItem('lastLoggedEmail');

    if (!email) {
      this.errorMessage.set('Nenhum e-mail salvo para biometria. Faça login com senha primeiro.');
      return;
    }

    this.isLoading.set(true);

    try {
      const authResult = await this.webauthnService.authenticateWithPasskey(email);

      const currentUser =
        authResult && typeof authResult === 'object' && 'user' in authResult
          ? authResult.user
          : await this.authService.getCurrentUserAsync();
      if (currentUser) {
        const isEmpresa = await this.authService.isEmpresaAccount(currentUser.uid);
        if (isEmpresa) {
          await this.authService.logout();
          this.errorMessage.set(
            'Esta conta é corporativa. Para acessá-la, utilize o login Meu Cofrin Empresas em /empresas/login.'
          );
          this.isLoading.set(false);
          return;
        }
      }

      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('lastLoggedEmail', email);
      }

      const returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/dashboard';
      this.router.navigateByUrl(returnUrl);
    } catch (error: any) {
      this.errorMessage.set(error.message || 'Falha ao autenticar com biometria.');
      console.error(error);
    } finally {
      this.isLoading.set(false);
    }
  }

  async loginWithGoogle() {
    this.errorMessage.set(null);
    this.isLoading.set(true);

    try {
      const userCredential = await this.authService.loginWithGoogle();

      const isEmpresa = await this.authService.isEmpresaAccount(userCredential.user.uid);
      if (isEmpresa) {
        await this.authService.logout();
        this.errorMessage.set(
          'Esta conta é corporativa. Para acessá-la, utilize o login Meu Cofrin Empresas em /empresas/login.'
        );
        this.isLoading.set(false);
        return;
      }

      // Attempt to save email if we could extract it from user profile, but since we use authService, we'll just save the email if it's there
      if (this.loginForm.get('email')?.value && typeof localStorage !== 'undefined') {
        localStorage.setItem('lastLoggedEmail', this.loginForm.get('email')?.value!);
      }

      const returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/dashboard';
      this.router.navigateByUrl(returnUrl);
    } catch (error: any) {
      this.errorMessage.set('Falha ao autenticar com o Google. Tente novamente.');
      console.error(error);
    } finally {
      this.isLoading.set(false);
    }
  }
}
