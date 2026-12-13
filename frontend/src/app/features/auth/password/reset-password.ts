import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { No9taApiService } from '../../../core/no9ta-api.service';
import { No9taLogo } from '../../../shared/no9ta-logo/no9ta-logo';

export const MIN_PASSWORD_LENGTH = 8;

/** Returns the error to show, or '' when the two passwords can be sent. */
export function newPasswordError(password: string, confirmation: string): string {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`;
  }

  if (password.length > 128) {
    return 'Le mot de passe doit contenir au plus 128 caractères.';
  }

  if (password !== confirmation) {
    return 'Les deux mots de passe ne sont pas identiques.';
  }

  return '';
}

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [FormsModule, RouterLink, No9taLogo],
  templateUrl: './reset-password.html',
})
export class ResetPasswordPage implements OnInit {
  private readonly api = inject(No9taApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly minLength = MIN_PASSWORD_LENGTH;

  token = '';
  password = '';
  confirmation = '';
  loading = false;
  error = '';
  /** True when the link itself is unusable (missing, expired, used): offer a new one. */
  linkUnusable = false;

  ngOnInit(): void {
    this.token = this.route.snapshot.queryParamMap.get('token') ?? '';

    if (!this.token) {
      this.linkUnusable = true;
      this.error = 'Lien incomplet : ouvre le lien reçu par email, ou demande un nouveau lien.';
    }
  }

  submit(): void {
    this.error = newPasswordError(this.password, this.confirmation);

    if (this.error || !this.token) {
      return;
    }

    this.loading = true;
    this.api
      .resetPassword(this.token, this.password)
      .pipe(
        finalize(() => {
          this.loading = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: () => {
          this.router.navigate(['/auth'], { queryParams: { reinitialise: '1' } });
        },
        error: (error: unknown) => {
          this.error = this.api.extractMessage(error);
          this.linkUnusable = /lien/i.test(this.error);
        },
      });
  }
}
