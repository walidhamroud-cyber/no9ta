import { Routes } from '@angular/router';
import { AuthPage } from './features/auth/auth';
import { Splash } from './features/customer/splash/splash';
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
    path: 'app',
    component: Dashboard,
  },
  {
    path: '**',
    redirectTo: '',
  },
];
