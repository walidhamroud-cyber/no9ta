import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import type {
  AuthResponse,
  CoffeeShopResponse,
  CoffeeShopsResponse,
  CustomerResponse,
  CustomersResponse,
  DashboardStatsResponse,
  MemberResponse,
  MembersResponse,
  ProductResponse,
  ProductsResponse,
  RegisterResponse,
  ShopRole,
  TransactionMutationResponse,
  TransactionsResponse,
  User,
} from './no9ta.models';
import { environment } from '../../environments/environment';
import { translateServerMessage } from './server-messages';
import { SessionService } from './session.service';

interface ApiErrorBody {
  message?: string;
}

@Injectable({
  providedIn: 'root',
})
export class No9taApiService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(SessionService);
  private readonly apiBase = environment.apiUrl;

  register(data: { name: string; email: string; password: string }) {
    return this.http.post<RegisterResponse>(`${this.apiBase}/auth/register`, data);
  }

  login(data: { email: string; password: string }) {
    return this.http.post<AuthResponse>(`${this.apiBase}/auth/login`, data);
  }

  me() {
    return this.http.get<{ user: User }>(`${this.apiBase}/auth/me`, this.authOptions());
  }

  getCoffeeShops() {
    return this.http.get<CoffeeShopsResponse>(`${this.apiBase}/coffee-shops/my`, this.authOptions());
  }

  createCoffeeShop(data: { name: string; phone?: string; address?: string }) {
    return this.http.post<CoffeeShopResponse>(
      `${this.apiBase}/coffee-shops`,
      data,
      this.authOptions(),
    );
  }

  getProducts(coffeeShopId: string) {
    return this.http.get<ProductsResponse>(
      `${this.apiBase}/coffee-shops/${encodeURIComponent(coffeeShopId)}/products`,
    );
  }

  createProduct(
    coffeeShopId: string,
    data: {
      name: string;
      description?: string;
      price: number;
      pointsReward: number;
      image: File;
    },
  ) {
    const formData = new FormData();
    formData.append('name', data.name);
    formData.append('description', data.description ?? '');
    formData.append('price', String(data.price));
    formData.append('pointsReward', String(data.pointsReward));
    formData.append('image', data.image);

    return this.http.post<ProductResponse>(
      `${this.apiBase}/coffee-shops/${encodeURIComponent(coffeeShopId)}/products`,
      formData,
      this.authOptions(),
    );
  }

  getArchivedProducts(coffeeShopId: string) {
    return this.http.get<ProductsResponse>(
      `${this.apiBase}/coffee-shops/${encodeURIComponent(coffeeShopId)}/products/archived`,
      this.authOptions(),
    );
  }

  /** Edit, archive (isActive: false) or restore (isActive: true). With an image, sent as multipart. */
  updateProduct(
    coffeeShopId: string,
    productId: string,
    data: Partial<{
      name: string;
      description: string;
      price: number;
      pointsReward: number;
      isActive: boolean;
    }>,
    image?: File | null,
  ) {
    let body: FormData | typeof data = data;

    if (image) {
      const formData = new FormData();

      for (const [key, value] of Object.entries(data)) {
        if (value !== undefined) {
          formData.append(key, String(value));
        }
      }

      formData.append('image', image);
      body = formData;
    }

    return this.http.patch<ProductResponse>(
      `${this.apiBase}/coffee-shops/${encodeURIComponent(coffeeShopId)}/products/${encodeURIComponent(
        productId,
      )}`,
      body,
      this.authOptions(),
    );
  }

  getCustomers(coffeeShopId: string) {
    return this.http.get<CustomersResponse>(
      `${this.apiBase}/coffee-shops/${encodeURIComponent(coffeeShopId)}/customers`,
      this.authOptions(),
    );
  }

  /** Cashier search: part of the name or of the phone, at most 8 results. */
  searchCustomers(coffeeShopId: string, search: string) {
    return this.http.get<CustomersResponse>(
      `${this.apiBase}/coffee-shops/${encodeURIComponent(coffeeShopId)}/customers`,
      { ...this.authOptions(), params: { search } },
    );
  }

  updateCustomer(coffeeShopId: string, customerId: string, data: { name?: string; phone?: string }) {
    return this.http.patch<CustomerResponse>(
      `${this.apiBase}/coffee-shops/${encodeURIComponent(coffeeShopId)}/customers/${encodeURIComponent(
        customerId,
      )}`,
      data,
      this.authOptions(),
    );
  }

  forgotPassword(email: string) {
    return this.http.post<{ message: string }>(`${this.apiBase}/auth/forgot-password`, { email });
  }

  resetPassword(token: string, password: string) {
    return this.http.post<{ message: string }>(`${this.apiBase}/auth/reset-password`, { token, password });
  }

  createCustomer(coffeeShopId: string, data: { name?: string; phone: string }) {
    return this.http.post<CustomerResponse>(
      `${this.apiBase}/coffee-shops/${encodeURIComponent(coffeeShopId)}/customers`,
      data,
      this.authOptions(),
    );
  }

  earnPoints(coffeeShopId: string, data: { customerId: string; productId: string }) {
    return this.http.post<TransactionMutationResponse>(
      `${this.apiBase}/coffee-shops/${encodeURIComponent(coffeeShopId)}/transactions/earn`,
      data,
      this.authOptions(),
    );
  }

  redeemPoints(coffeeShopId: string, data: { customerId: string; points: number; note?: string }) {
    return this.http.post<TransactionMutationResponse>(
      `${this.apiBase}/coffee-shops/${encodeURIComponent(coffeeShopId)}/transactions/redeem`,
      data,
      this.authOptions(),
    );
  }

  getTransactions(coffeeShopId: string) {
    return this.http.get<TransactionsResponse>(
      `${this.apiBase}/coffee-shops/${encodeURIComponent(coffeeShopId)}/transactions`,
      this.authOptions(),
    );
  }

  getDashboardStats(coffeeShopId: string) {
    return this.http.get<DashboardStatsResponse>(
      `${this.apiBase}/coffee-shops/${encodeURIComponent(coffeeShopId)}/dashboard/stats`,
      this.authOptions(),
    );
  }

  getMembers(coffeeShopId: string) {
    return this.http.get<MembersResponse>(
      `${this.apiBase}/coffee-shops/${encodeURIComponent(coffeeShopId)}/members`,
      this.authOptions(),
    );
  }

  addMember(coffeeShopId: string, data: { email: string; role: Exclude<ShopRole, 'OWNER'> }) {
    return this.http.post<MemberResponse>(
      `${this.apiBase}/coffee-shops/${encodeURIComponent(coffeeShopId)}/members`,
      data,
      this.authOptions(),
    );
  }

  updateMemberRole(coffeeShopId: string, memberId: string, role: Exclude<ShopRole, 'OWNER'>) {
    return this.http.patch<MemberResponse>(
      `${this.apiBase}/coffee-shops/${encodeURIComponent(coffeeShopId)}/members/${encodeURIComponent(
        memberId,
      )}`,
      { role },
      this.authOptions(),
    );
  }

  removeMember(coffeeShopId: string, memberId: string) {
    return this.http.delete<{ message: string }>(
      `${this.apiBase}/coffee-shops/${encodeURIComponent(coffeeShopId)}/members/${encodeURIComponent(
        memberId,
      )}`,
      this.authOptions(),
    );
  }

  extractMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      // status 0: the request never got an HTTP answer (API down, network, CORS refusal).
      if (error.status === 0) {
        return 'Serveur injoignable. Vérifie ta connexion ou réessaie dans un instant.';
      }

      if (error.status === 429) {
        return 'Trop de tentatives. Réessaie dans quelques minutes.';
      }

      if (error.status >= 500) {
        return 'Erreur du serveur. Réessaie dans un instant.';
      }

      const body = error.error as ApiErrorBody | null;
      return body?.message
        ? translateServerMessage(body.message)
        : 'Action impossible pour le moment.';
    }

    return 'Action impossible pour le moment.';
  }

  /** Error message for the login / register screen. */
  extractAuthMessage(error: unknown, mode: 'login' | 'register'): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401 && mode === 'login') {
        return 'Identifiants invalides : email ou mot de passe incorrect.';
      }

      if (error.status === 409 && mode === 'register') {
        return 'Un compte existe déjà avec cet email.';
      }
    }

    return this.extractMessage(error);
  }

  private authOptions(): { headers: HttpHeaders } {
    const token = this.session.token();
    const headers = token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();

    return { headers };
  }
}
