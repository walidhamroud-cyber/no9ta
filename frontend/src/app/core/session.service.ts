import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';

import type { User } from './no9ta.models';

const TOKEN_KEY = 'no9ta.token';
const USER_KEY = 'no9ta.user';
const DEMO_KEY = 'no9ta.demo';

const demoUser: User = {
  id: 'demo-user',
  name: 'Équipe No9ta',
  email: 'demo@no9ta.local',
  role: 'USER',
};

@Injectable({
  providedIn: 'root',
})
export class SessionService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly browser = isPlatformBrowser(this.platformId);

  readonly token = signal<string | null>(null);
  readonly user = signal<User | null>(null);
  readonly demoMode = signal(false);
  readonly canEnterApp = computed(() => Boolean(this.token()) || this.demoMode());

  constructor() {
    if (!this.browser) {
      return;
    }

    const token = this.readStorage(TOKEN_KEY);
    const storedUser = this.readStorage(USER_KEY);
    const demoMode = this.readStorage(DEMO_KEY) === 'true';

    this.token.set(token);
    this.demoMode.set(demoMode);

    if (storedUser) {
      try {
        this.user.set(JSON.parse(storedUser) as User);
      } catch {
        this.user.set(demoMode ? demoUser : null);
      }
    } else if (demoMode) {
      this.user.set(demoUser);
    }
  }

  setSession(token: string, user: User): void {
    this.token.set(token);
    this.user.set(user);
    this.demoMode.set(false);
    this.writeStorage(TOKEN_KEY, token);
    this.writeStorage(USER_KEY, JSON.stringify(user));
    this.writeStorage(DEMO_KEY, 'false');
  }

  startDemoSession(): void {
    this.token.set(null);
    this.user.set(demoUser);
    this.demoMode.set(true);
    this.removeStorage(TOKEN_KEY);
    this.writeStorage(USER_KEY, JSON.stringify(demoUser));
    this.writeStorage(DEMO_KEY, 'true');
  }

  clear(): void {
    this.token.set(null);
    this.user.set(null);
    this.demoMode.set(false);
    this.removeStorage(TOKEN_KEY);
    this.removeStorage(USER_KEY);
    this.removeStorage(DEMO_KEY);
  }

  private readStorage(key: string): string | null {
    if (!this.browser) {
      return null;
    }

    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private writeStorage(key: string, value: string): void {
    if (!this.browser) {
      return;
    }

    try {
      window.localStorage.setItem(key, value);
    } catch {
      return;
    }
  }

  private removeStorage(key: string): void {
    if (!this.browser) {
      return;
    }

    try {
      window.localStorage.removeItem(key);
    } catch {
      return;
    }
  }
}
