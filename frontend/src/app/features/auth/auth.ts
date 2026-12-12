import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize, switchMap } from 'rxjs';

import type { AuthResponse } from '../../core/no9ta.models';
import { No9taApiService } from '../../core/no9ta-api.service';
import { SessionService } from '../../core/session.service';
import { No9taLogo } from '../../shared/no9ta-logo/no9ta-logo';

type AuthMode = 'login' | 'register';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [FormsModule, RouterLink, No9taLogo],
  templateUrl: './auth.html',
  styleUrl: './auth.scss',
})
export class AuthPage {
  private readonly api = inject(No9taApiService);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);

  mode: AuthMode = 'login';
  loading = false;
  error = '';

  form = {
    name: '',
    email: '',
    password: '',
  };

  setMode(mode: AuthMode): void {
    this.mode = mode;
    this.error = '';
  }

  submit(): void {
    this.error = '';

    if (!this.form.email.trim() || !this.form.password) {
      this.error = 'Email et mot de passe sont requis.';
      return;
    }

    if (this.mode === 'register' && !this.form.name.trim()) {
      this.error = 'Le nom est requis.';
      return;
    }

    if (this.form.password.length < 8) {
      this.error = 'Le mot de passe doit contenir au moins 8 caracteres.';
      return;
    }

    this.loading = true;

    const credentials = {
      email: this.form.email.trim().toLowerCase(),
      password: this.form.password,
    };

    const request =
      this.mode === 'register'
        ? this.api
            .register({
              name: this.form.name.trim(),
              ...credentials,
            })
            .pipe(switchMap(() => this.api.login(credentials)))
        : this.api.login(credentials);

    request.pipe(finalize(() => (this.loading = false))).subscribe({
      next: (response) => this.completeLogin(response),
      error: (error: unknown) => {
        this.error = this.api.extractMessage(error);
      },
    });
  }

  startDemo(): void {
    this.session.startDemoSession();
    this.router.navigate(['/app'], { queryParams: { demo: '1' } });
  }

  private completeLogin(response: AuthResponse): void {
    this.session.setSession(response.token, response.user);
    this.router.navigate(['/app']);
  }
}
