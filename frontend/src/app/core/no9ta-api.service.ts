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
  ) {
    return this.http.patch<ProductResponse>(
      `${this.apiBase}/coffee-shops/${encodeURIComponent(coffeeShopId)}/products/${encodeURIComponent(
        productId,
      )}`,
      data,
      this.authOptions(),
    );
  }

  getCustomers(coffeeShopId: string) {
    return this.http.get<CustomersResponse>(
      `${this.apiBase}/coffee-shops/${encodeURIComponent(coffeeShopId)}/customers`,
      this.authOptions(),
    );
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
      const body = error.error as ApiErrorBody | null;
      return body?.message ?? 'Action impossible pour le moment.';
    }

    return 'Action impossible pour le moment.';
  }

  private authOptions(): { headers: HttpHeaders } {
    const token = this.session.token();
    const headers = token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();

    return { headers };
  }
}
