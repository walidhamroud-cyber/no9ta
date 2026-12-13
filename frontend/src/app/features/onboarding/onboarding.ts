import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { SessionService } from '../../core/session.service';
import { LegalLinks } from '../../shared/legal-links/legal-links';
import { No9taLogo } from '../../shared/no9ta-logo/no9ta-logo';

@Component({
  selector: 'app-onboarding',
  standalone: true,
  imports: [RouterLink, No9taLogo, LegalLinks],
  templateUrl: './onboarding.html',
  styleUrl: './onboarding.scss',
})
export class Onboarding {
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);

  startDemo(): void {
    this.session.startDemoSession();
    this.router.navigate(['/app'], { queryParams: { demo: '1' } });
  }
}
