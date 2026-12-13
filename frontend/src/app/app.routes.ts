import { Routes } from '@angular/router';
import { AuthPage } from './features/auth/auth';
import { ForgotPasswordPage } from './features/auth/password/forgot-password';
import { ResetPasswordPage } from './features/auth/password/reset-password';
import { Splash } from './features/customer/splash/splash';
import { LegalPage } from './features/legal/legal-page';
import { Dashboard } from './features/merchant/dashboard/dashboard';
import { Onboarding } from './features/onboarding/onboarding';

export const routes: Routes = [
  {
    path: '',
    component: Splash,
  },
  {
    path: 'onboarding',
    component: Onboarding,
  },
  {
    path: 'auth',
    component: AuthPage,
  },
  {
    path: 'mot-de-passe-oublie',
    component: ForgotPasswordPage,
    title: 'Mot de passe oublié - No9ta',
  },
  {
    path: 'reinitialiser-mot-de-passe',
    component: ResetPasswordPage,
    title: 'Nouveau mot de passe - No9ta',
  },
  {
    path: 'confidentialite',
    component: LegalPage,
    data: { kind: 'privacy' },
    title: 'Confidentialité - No9ta',
  },
  {
    path: 'conditions',
    component: LegalPage,
    data: { kind: 'terms' },
    title: "Conditions d'utilisation - No9ta",
  },
  {
    path: 'app',
    component: Dashboard,
  },
  {
    path: '**',
    redirectTo: '',
  },
];
