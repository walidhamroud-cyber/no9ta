import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { No9taApiService } from '../../../core/no9ta-api.service';
import { isValidEmail, normalizeEmail } from '../../../core/validators';
import { LegalLinks } from '../../../shared/legal-links/legal-links';
import { No9taLogo } from '../../../shared/no9ta-logo/no9ta-logo';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [FormsModule, RouterLink, No9taLogo, LegalLinks],
  templateUrl: './forgot-password.html',
})
export class ForgotPasswordPage {
  private readonly api = inject(No9taApiService);
  private readonly cdr = inject(ChangeDetectorRef);

  email = '';
  loading = false;
  error = '';
  sent = false;

  submit(): void {
    this.error = '';

    if (!this.email.trim()) {
      this.error = "L'email est requis.";
      return;
    }

    if (!isValidEmail(this.email)) {
      this.error = "Format d'email invalide (exemple : team@no9ta.ma).";
      return;
    }

    this.loading = true;
    this.api
      .forgotPassword(normalizeEmail(this.email))
      .pipe(
        finalize(() => {
          this.loading = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: () => {
          this.sent = true;
        },
        error: (error: unknown) => {
          this.error = this.api.extractMessage(error);
        },
      });
  }
}
