// À faire valider par un juriste.
// Modèle de texte (loi marocaine 09-08 sur la protection des données personnelles) :
// à compléter (raison sociale, adresse, numéro de déclaration CNDP) et à faire relire
// avant toute mise en production.
import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { No9taLogo } from '../../shared/no9ta-logo/no9ta-logo';

export type LegalKind = 'privacy' | 'terms';

/** Contact for data requests, shown on both pages. To replace with the real address. */
export const LEGAL_CONTACT_EMAIL = 'contact@no9ta.ma';

@Component({
  selector: 'app-legal-page',
  standalone: true,
  imports: [RouterLink, No9taLogo],
  templateUrl: './legal-page.html',
  styleUrl: './legal-page.scss',
})
export class LegalPage {
  private readonly route = inject(ActivatedRoute);

  readonly kind: LegalKind = this.route.snapshot.data['kind'] === 'terms' ? 'terms' : 'privacy';
  readonly contactEmail = LEGAL_CONTACT_EMAIL;
  /** Date of the last update of these texts. */
  readonly updatedAt = '12 décembre 2026';
}
