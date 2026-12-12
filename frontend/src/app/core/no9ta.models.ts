export type PlatformRole = 'USER' | 'ADMIN';
export type ShopRole = 'OWNER' | 'MANAGER' | 'STAFF';
export type PointTransactionType = 'EARN' | 'REDEEM' | 'ADJUSTMENT';

export interface User {
  id: string;
  name: string;
  email: string;
  role: PlatformRole;
  createdAt?: string;
}

export interface CoffeeShop {
  id: string;
  name: string;
  slug: string;
  phone?: string | null;
  address?: string | null;
  role: ShopRole;
  createdAt?: string;
  updatedAt?: string;
}

export interface Product {
  id: string;
  name: string;
  description?: string | null;
  price: number | string;
  imageUrl?: string | null;
  imagePublicId?: string | null;
  pointsReward: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Customer {
  id: string;
  name?: string | null;
  phone: string;
  pointsBalance: number;
  createdAt?: string;
}

export interface Member {
  id: string;
  role: ShopRole;
  createdAt?: string;
  user: User;
}

export interface PointTransaction {
  id: string;
  type: PointTransactionType;
  points: number;
  note?: string | null;
  createdAt?: string;
  customer?: Pick<Customer, 'id' | 'name' | 'phone'> | null;
  product?: Pick<Product, 'id' | 'name'> | null;
}

export interface DashboardStats {
  totalCustomers: number;
  totalProducts: number;
  totalPointsEarned: number;
  totalPointsRedeemed: number;
  activePointsBalance: number;
  totalTransactions: number;
}

export interface AuthResponse {
  message: string;
  token: string;
  user: User;
}

export interface RegisterResponse {
  message: string;
  user: User;
}

export interface CoffeeShopsResponse {
  coffeeShops: CoffeeShop[];
}

export interface CoffeeShopResponse {
  message: string;
  coffeeShop: CoffeeShop;
}

export interface ProductsResponse {
  products: Product[];
}

export interface ProductResponse {
  message: string;
  product: Product;
}

export interface CustomersResponse {
  customers: Customer[];
}

export interface CustomerResponse {
  message: string;
  customer: Customer;
}

export interface DashboardStatsResponse {
  stats: DashboardStats;
}

export interface TransactionsResponse {
  transactions: PointTransaction[];
}

export interface TransactionMutationResponse {
  message: string;
  transaction: PointTransaction;
  customer: Customer;
}

export interface MembersResponse {
  members: Member[];
}

export interface MemberResponse {
  message: string;
  membership: Member;
}
