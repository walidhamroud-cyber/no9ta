import { isPlatformBrowser } from '@angular/common';
import { Component, OnDestroy, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { Router } from '@angular/router';

import { SessionService } from '../../../core/session.service';
import { No9taLogo } from '../../../shared/no9ta-logo/no9ta-logo';

@Component({
  selector: 'app-splash',
  standalone: true,
  imports: [No9taLogo],
  templateUrl: './splash.html',
  styleUrl: './splash.scss',
})
export class Splash implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly platformId = inject(PLATFORM_ID);
  private redirectTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.redirectTimer = setTimeout(() => {
      this.router.navigate([this.session.canEnterApp() ? '/app' : '/onboarding']);
    }, 1600);
  }

  ngOnDestroy(): void {
    if (this.redirectTimer) {
      clearTimeout(this.redirectTimer);
    }
  }
}
