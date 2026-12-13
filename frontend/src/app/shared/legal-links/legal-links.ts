import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Footer links to the legal pages (home and login). */
@Component({
  selector: 'app-legal-links',
  standalone: true,
  imports: [RouterLink],
  template: `
    <nav class="legal-links" aria-label="Informations légales">
      <a routerLink="/confidentialite">Confidentialité</a>
      <span aria-hidden="true">·</span>
      <a routerLink="/conditions">Conditions d'utilisation</a>
    </nav>
  `,
  styles: `
    .legal-links {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 10px;
      color: var(--muted);
      font-size: 13px;
      font-weight: 700;
    }

    a {
      display: inline-flex;
      min-height: 44px;
      align-items: center;
      text-decoration: underline;
      text-underline-offset: 3px;
    }

    a:hover {
      color: var(--ink);
    }
  `,
})
export class LegalLinks {}
