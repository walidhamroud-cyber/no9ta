import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, switchMap } from 'rxjs';

import type { AuthResponse } from '../../core/no9ta.models';
import { No9taApiService } from '../../core/no9ta-api.service';
import { SessionService } from '../../core/session.service';
import { MAX_NAME_LENGTH, isValidEmail, normalizeEmail } from '../../core/validators';
import { LegalLinks } from '../../shared/legal-links/legal-links';
import { No9taLogo } from '../../shared/no9ta-logo/no9ta-logo';

type AuthMode = 'login' | 'register';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [FormsModule, RouterLink, No9taLogo, LegalLinks],
  templateUrl: './auth.html',
  styleUrl: './auth.scss',
})
export class AuthPage implements OnInit {
  private readonly api = inject(No9taApiService);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly route = inject(ActivatedRoute);

  readonly maxNameLength = MAX_NAME_LENGTH;

  mode: AuthMode = 'login';
  loading = false;
  error = '';
  success = '';

  form = {
    name: '',
    email: '',
    password: '',
  };

  ngOnInit(): void {
    // Back from the "new password" page.
    if (this.route.snapshot.queryParamMap.get('reinitialise') === '1') {
      this.success = 'Mot de passe modifié. Connecte-toi avec ton nouveau mot de passe.';
    }
  }

  setMode(mode: AuthMode): void {
    this.mode = mode;
    this.error = '';
    this.success = '';
  }

  submit(): void {
    this.error = '';
    this.success = '';

    if (!this.form.email.trim() || !this.form.password) {
      this.error = 'Email et mot de passe sont requis.';
      return;
    }

    if (!isValidEmail(this.form.email)) {
      this.error = "Format d'email invalide (exemple : team@no9ta.ma).";
      return;
    }

    if (this.mode === 'register' && this.form.name.trim().length < 2) {
      this.error = 'Le nom doit contenir au moins 2 caractères.';
      return;
    }

    if (this.mode === 'register' && this.form.name.trim().length > MAX_NAME_LENGTH) {
      this.error = `Le nom ne doit pas dépasser ${MAX_NAME_LENGTH} caractères.`;
      return;
    }

    if (this.form.password.length < 8) {
      this.error = 'Le mot de passe doit contenir au moins 8 caractères.';
      return;
    }

    this.loading = true;

    const credentials = {
      email: normalizeEmail(this.form.email),
      password: this.form.password,
    };
    const mode = this.mode;

    const request =
      mode === 'register'
        ? this.api
            .register({
              name: this.form.name.trim(),
              ...credentials,
            })
            .pipe(switchMap(() => this.api.login(credentials)))
        : this.api.login(credentials);

    // The app runs without zone.js: HTTP callbacks do not refresh the view by
    // themselves, so mark it for check once the request settles (success or error).
    request
      .pipe(
        finalize(() => {
          this.loading = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (response) => this.completeLogin(response),
        error: (error: unknown) => {
          this.error = this.api.extractAuthMessage(error, mode);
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
