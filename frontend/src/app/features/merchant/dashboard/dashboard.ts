import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  ViewChild,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MonoTypeOperatorFunction, finalize, forkJoin } from 'rxjs';

import type {
  CoffeeShop,
  Customer,
  DashboardStats,
  Member,
  PointTransaction,
  Product,
  ShopRole,
} from '../../../core/no9ta.models';
import { No9taApiService } from '../../../core/no9ta-api.service';
import { SessionService } from '../../../core/session.service';
import { translateTransactionNote } from '../../../core/server-messages';
import {
  MAX_NAME_LENGTH,
  MAX_POINTS_PER_PRODUCT,
  formatPhone,
  isEmailTaken,
  isPhoneTaken,
  isValidEmail,
  normalizeEmail,
  normalizeMoroccanPhone,
  phoneSuffix,
} from '../../../core/validators';
import { No9taLogo } from '../../../shared/no9ta-logo/no9ta-logo';

type DashboardTab = 'overview' | 'customers' | 'products' | 'transactions' | 'team';
type NoticeTone = 'info' | 'success' | 'danger';
type DataMode = 'api' | 'demo';

interface Notice {
  tone: NoticeTone;
  text: string;
}

/** A destructive action waiting for the user to confirm it in the row. */
interface PendingConfirm {
  kind: 'archive-product' | 'remove-member';
  id: string;
}

/** Success messages disappear after this delay (ms). */
const SUCCESS_NOTICE_DURATION = 4000;

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, No9taLogo],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard implements OnInit, OnDestroy {
  readonly session = inject(SessionService);

  private readonly api = inject(No9taApiService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly browser = isPlatformBrowser(this.platformId);

  @ViewChild('productImageInput') private productImageInput?: ElementRef<HTMLInputElement>;

  private noticeTimer: ReturnType<typeof setTimeout> | undefined;

  readonly maxNameLength = MAX_NAME_LENGTH;
  readonly maxPointsPerProduct = MAX_POINTS_PER_PRODUCT;
  readonly formatPhone = formatPhone;

  pendingConfirm: PendingConfirm | null = null;

  readonly navItems: { id: DashboardTab; label: string; icon: string }[] = [
    { id: 'overview', label: 'Vue globale', icon: '01' },
    { id: 'customers', label: 'Clients', icon: '02' },
    { id: 'products', label: 'Produits', icon: '03' },
    { id: 'transactions', label: 'Points', icon: '04' },
    { id: 'team', label: 'Équipe', icon: '05' },
  ];

  activeTab: DashboardTab = 'overview';
  dataMode: DataMode = 'api';
  loading = true;
  busyAction = '';
  notice: Notice | null = null;

  shops: CoffeeShop[] = [];
  activeShopId = '';
  stats: DashboardStats | null = null;
  customers: Customer[] = [];
  products: Product[] = [];
  transactions: PointTransaction[] = [];
  members: Member[] = [];

  shopForm = {
    name: '',
    phone: '',
    address: '',
  };

  customerForm = {
    name: '',
    phone: '',
  };

  productForm = {
    name: '',
    description: '',
    price: null as number | null,
    pointsReward: 0,
    imageFile: null as File | null,
    previewUrl: '',
  };

  earnForm = {
    customerId: '',
    productId: '',
  };

  redeemForm = {
    customerId: '',
    points: 25,
    note: '',
  };

  memberForm = {
    email: '',
    role: 'STAFF' as Exclude<ShopRole, 'OWNER'>,
  };

  ngOnInit(): void {
    if (this.route.snapshot.queryParamMap.get('demo') === '1' && !this.session.canEnterApp()) {
      this.session.startDemoSession();
    }

    if (!this.session.canEnterApp()) {
      if (this.browser) {
        this.router.navigate(['/auth']);
      }

      return;
    }

    this.loadWorkspace();
  }

  get activeShop(): CoffeeShop | undefined {
    return this.shops.find((shop) => shop.id === this.activeShopId);
  }

  get currentUserName(): string {
    return this.session.user()?.name ?? 'Équipe No9ta';
  }

  get canManageProducts(): boolean {
    const role = this.activeShop?.role;
    return role === 'OWNER' || role === 'MANAGER';
  }

  get canManageTeam(): boolean {
    return this.activeShop?.role === 'OWNER';
  }

  ngOnDestroy(): void {
    clearTimeout(this.noticeTimer);
  }

  setTab(tab: DashboardTab): void {
    this.activeTab = tab;
    this.clearNotice();
    this.pendingConfirm = null;
  }

  loadWorkspace(): void {
    if (this.session.demoMode()) {
      this.loadDemoWorkspace();
      return;
    }

    this.loading = true;
    this.notice = null;

    this.api
      .getCoffeeShops()
      .pipe(this.settle('loading'))
      .subscribe({
        next: ({ coffeeShops }) => {
          this.dataMode = 'api';
          this.shops = coffeeShops;
          this.activeShopId = this.activeShopId || this.shops[0]?.id || '';

          if (this.activeShopId) {
            this.loadShopData();
          }
        },
        error: () => {
          this.loadDemoWorkspace('Backend indisponible, démo locale activée.');
        },
      });
  }

  selectShop(shopId: string): void {
    this.activeShopId = shopId;

    if (this.dataMode === 'demo') {
      this.refreshStatsFromLocal();
      return;
    }

    this.loadShopData();
  }

  refresh(): void {
    this.clearNotice();
    this.pendingConfirm = null;
    this.loadWorkspace();
  }

  /** Customer label in the cashier dropdowns: name + end of phone, to tell homonyms apart. */
  customerOptionLabel(customer: Customer): string {
    const suffix = phoneSuffix(customer.phone);
    const name = this.customerName(customer);

    return customer.name?.trim() && suffix ? `${name} (...${suffix})` : name;
  }

  /** Second line of a transaction: product, otherwise the redeem note. */
  transactionLabel(transaction: PointTransaction): string {
    return transaction.product?.name ?? (this.transactionNote(transaction) || 'Opération manuelle');
  }

  /** Transaction note in French (older API versions wrote English notes). */
  transactionNote(transaction: PointTransaction): string {
    return transaction.note ? translateTransactionNote(transaction.note) : '';
  }

  /** "1 client", "3 clients", "0 client". */
  plural(count: number, singular: string, pluralForm = `${singular}s`): string {
    return `${count} ${count > 1 ? pluralForm : singular}`;
  }

  isConfirming(kind: PendingConfirm['kind'], id: string): boolean {
    return this.pendingConfirm?.kind === kind && this.pendingConfirm.id === id;
  }

  askConfirm(kind: PendingConfirm['kind'], id: string): void {
    this.pendingConfirm = { kind, id };
  }

  cancelConfirm(): void {
    this.pendingConfirm = null;
  }

  createShop(): void {
    const name = this.shopForm.name.trim();

    if (!name) {
      this.setNotice('danger', 'Le nom du coffee shop est requis.');
      return;
    }

    if (this.dataMode === 'demo' || this.session.demoMode()) {
      const shop: CoffeeShop = {
        id: `demo-shop-${Date.now()}`,
        name,
        slug: this.slugify(name),
        phone: this.shopForm.phone.trim() || null,
        address: this.shopForm.address.trim() || null,
        role: 'OWNER',
        createdAt: new Date().toISOString(),
      };

      this.shops = [shop, ...this.shops];
      this.activeShopId = shop.id;
      this.resetShopForm();
      this.setNotice('success', 'Coffee shop créé en démo.');
      return;
    }

    this.busyAction = 'shop';
    this.api
      .createCoffeeShop({
        name,
        phone: this.shopForm.phone.trim(),
        address: this.shopForm.address.trim(),
      })
      .pipe(this.settle())
      .subscribe({
        next: ({ coffeeShop: created }) => {
          // The creator is always OWNER; older backends did not send the role.
          const coffeeShop: CoffeeShop = { ...created, role: created.role ?? 'OWNER' };
          this.shops = [coffeeShop, ...this.shops];
          this.activeShopId = coffeeShop.id;
          this.resetShopForm();
          this.setNotice('success', 'Coffee shop créé.');
          this.loadShopData();
        },
        error: (error: unknown) => this.setNotice('danger', this.api.extractMessage(error)),
      });
  }

  createCustomer(): void {
    const rawPhone = this.customerForm.phone.trim();
    const name = this.customerForm.name.trim();

    if (!this.activeShopId || !rawPhone) {
      this.setNotice('danger', 'Le téléphone client est requis.');
      return;
    }

    const phone = normalizeMoroccanPhone(rawPhone);

    if (!phone) {
      this.setNotice(
        'danger',
        'Téléphone invalide : utilise un mobile marocain (+212 6XX XXX XXX, +212 7..., 06... ou 07...).',
      );
      return;
    }

    if (name.length > MAX_NAME_LENGTH) {
      this.setNotice('danger', `Le nom ne doit pas dépasser ${MAX_NAME_LENGTH} caractères.`);
      return;
    }

    if (isPhoneTaken(phone, this.customers.map((customer) => customer.phone))) {
      this.setNotice('danger', 'Ce téléphone est déjà utilisé par un autre client.');
      return;
    }

    if (this.isDemoMode()) {
      const customer: Customer = {
        id: `demo-customer-${Date.now()}`,
        name: name || null,
        phone,
        pointsBalance: 0,
        createdAt: new Date().toISOString(),
      };

      this.customers = [customer, ...this.customers];
      this.resetCustomerForm();
      this.refreshStatsFromLocal();
      this.setNotice('success', 'Client ajouté.');
      return;
    }

    this.busyAction = 'customer';
    this.api
      .createCustomer(this.activeShopId, {
        name,
        phone,
      })
      .pipe(this.settle())
      .subscribe({
        next: ({ customer }) => {
          this.customers = [customer, ...this.customers];
          this.resetCustomerForm();
          this.refreshStatsFromLocal();
          this.setNotice('success', 'Client ajouté.');
        },
        error: (error: unknown) => this.setNotice('danger', this.api.extractMessage(error)),
      });
  }

  selectProductImage(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    this.productForm.imageFile = file;
    this.productForm.previewUrl = '';

    if (!file) {
      return;
    }

    // A data URL (not a blob: URL) never needs revoking, so the preview and the
    // demo product keep working after the form is reset. In API mode the product
    // list shows the imageUrl returned by the backend instead.
    const reader = new FileReader();
    reader.onload = () => {
      if (this.productForm.imageFile === file) {
        this.productForm.previewUrl = String(reader.result ?? '');
        this.cdr.markForCheck();
      }
    };
    reader.readAsDataURL(file);
  }

  createProduct(): void {
    const name = this.productForm.name.trim();
    const price = Number(this.productForm.price);
    const pointsReward = Number(this.productForm.pointsReward);

    if (!this.activeShopId || !name || this.productForm.price === null || !Number.isFinite(price) || price <= 0) {
      this.setNotice('danger', 'Nom et prix produit sont requis.');
      return;
    }

    if (!Number.isInteger(pointsReward) || pointsReward < 0 || pointsReward > MAX_POINTS_PER_PRODUCT) {
      this.setNotice(
        'danger',
        `Les points doivent être un entier entre 0 et ${MAX_POINTS_PER_PRODUCT}.`,
      );
      return;
    }

    if (this.isDemoMode()) {
      const product: Product = {
        id: `demo-product-${Date.now()}`,
        name,
        description: this.productForm.description.trim() || null,
        price,
        pointsReward,
        imageUrl: this.productForm.previewUrl || null,
        isActive: true,
        createdAt: new Date().toISOString(),
      };

      this.products = [product, ...this.products];
      this.resetProductForm();
      this.refreshStatsFromLocal();
      this.setNotice('success', 'Produit ajouté.');
      return;
    }

    if (!this.productForm.imageFile) {
      this.setNotice('danger', 'Image produit requise pour le backend.');
      return;
    }

    this.busyAction = 'product';
    this.api
      .createProduct(this.activeShopId, {
        name,
        description: this.productForm.description.trim(),
        price,
        pointsReward,
        image: this.productForm.imageFile,
      })
      .pipe(this.settle())
      .subscribe({
        next: ({ product }) => {
          this.products = [product, ...this.products];
          this.resetProductForm();
          this.refreshStatsFromLocal();
          this.setNotice('success', 'Produit ajouté.');
        },
        error: (error: unknown) => this.setNotice('danger', this.api.extractMessage(error)),
      });
  }

  archiveProduct(product: Product): void {
    this.pendingConfirm = null;

    if (!this.canManageProducts) {
      this.setNotice('danger', 'Rôle insuffisant pour modifier les produits.');
      return;
    }

    if (this.isDemoMode()) {
      this.products = this.products.filter((item) => item.id !== product.id);
      this.refreshStatsFromLocal();
      this.setNotice('success', 'Produit archivé.');
      return;
    }

    this.busyAction = product.id;
    this.api
      .updateProduct(this.activeShopId, product.id, { isActive: false })
      .pipe(this.settle())
      .subscribe({
        next: () => {
          this.products = this.products.filter((item) => item.id !== product.id);
          this.refreshStatsFromLocal();
          this.setNotice('success', 'Produit archivé.');
        },
        error: (error: unknown) => this.setNotice('danger', this.api.extractMessage(error)),
      });
  }

  earnPoints(): void {
    if (!this.activeShopId || !this.earnForm.customerId || !this.earnForm.productId) {
      this.setNotice('danger', 'Client et produit sont requis.');
      return;
    }

    const product = this.products.find((item) => item.id === this.earnForm.productId);
    const customer = this.customers.find((item) => item.id === this.earnForm.customerId);

    if (!product || !customer) {
      this.setNotice('danger', 'Sélection invalide.');
      return;
    }

    if (product.pointsReward <= 0) {
      this.setNotice('danger', `${product.name} ne rapporte aucun point : aucune opération enregistrée.`);
      return;
    }

    if (this.isDemoMode()) {
      const points = product.pointsReward;
      const updatedCustomer = {
        ...customer,
        pointsBalance: customer.pointsBalance + points,
      };
      const transaction = this.buildTransaction('EARN', points, customer, product, `Produit : ${product.name}`);

      this.replaceCustomer(updatedCustomer);
      this.transactions = [transaction, ...this.transactions];
      this.refreshStatsFromLocal();
      this.setNotice('success', `${points} points ajoutés.`);
      return;
    }

    this.busyAction = 'earn';
    this.api
      .earnPoints(this.activeShopId, {
        customerId: this.earnForm.customerId,
        productId: this.earnForm.productId,
      })
      .pipe(this.settle())
      .subscribe({
        next: ({ customer: updatedCustomer, transaction }) => {
          this.replaceCustomer(updatedCustomer);
          this.transactions = [
            {
              ...transaction,
              customer: updatedCustomer,
              product: { id: product.id, name: product.name },
            },
            ...this.transactions,
          ];
          this.refreshStatsFromLocal();
          this.setNotice('success', `${product.pointsReward} points ajoutés.`);
        },
        error: (error: unknown) => this.setNotice('danger', this.api.extractMessage(error)),
      });
  }

  redeemPoints(): void {
    const points = Number(this.redeemForm.points);

    if (!this.activeShopId || !this.redeemForm.customerId || !Number.isInteger(points) || points <= 0) {
      this.setNotice('danger', 'Client et points valides sont requis.');
      return;
    }

    const customer = this.customers.find((item) => item.id === this.redeemForm.customerId);

    if (!customer) {
      this.setNotice('danger', 'Client introuvable.');
      return;
    }

    if (customer.pointsBalance < points) {
      this.setNotice('danger', 'Solde client insuffisant.');
      return;
    }

    if (this.isDemoMode()) {
      const updatedCustomer = {
        ...customer,
        pointsBalance: customer.pointsBalance - points,
      };
      const transaction = this.buildTransaction(
        'REDEEM',
        -points,
        customer,
        null,
        this.redeemForm.note.trim() || `Rachat de ${points} points`,
      );

      this.replaceCustomer(updatedCustomer);
      this.transactions = [transaction, ...this.transactions];
      this.redeemForm.note = '';
      this.refreshStatsFromLocal();
      this.setNotice('success', `${points} points utilisés.`);
      return;
    }

    this.busyAction = 'redeem';
    this.api
      .redeemPoints(this.activeShopId, {
        customerId: this.redeemForm.customerId,
        points,
        note: this.redeemForm.note.trim(),
      })
      .pipe(this.settle())
      .subscribe({
        next: ({ customer: updatedCustomer, transaction }) => {
          this.replaceCustomer(updatedCustomer);
          this.transactions = [
            {
              ...transaction,
              customer: updatedCustomer,
              product: null,
            },
            ...this.transactions,
          ];
          this.redeemForm.note = '';
          this.refreshStatsFromLocal();
          this.setNotice('success', `${points} points utilisés.`);
        },
        error: (error: unknown) => this.setNotice('danger', this.api.extractMessage(error)),
      });
  }

  addMember(): void {
    const email = normalizeEmail(this.memberForm.email);

    if (!this.activeShopId || !email) {
      this.setNotice('danger', 'Email membre requis.');
      return;
    }

    if (!this.canManageTeam) {
      this.setNotice('danger', "Seul le propriétaire peut modifier l'équipe.");
      return;
    }

    if (!isValidEmail(email)) {
      this.setNotice('danger', "Format d'email invalide (exemple : staff@no9ta.ma).");
      return;
    }

    const ownerEmails = [
      ...this.members.filter((member) => member.role === 'OWNER').map((member) => member.user.email),
      this.session.user()?.email ?? '',
    ].filter(Boolean);

    if (isEmailTaken(email, ownerEmails)) {
      this.setNotice('danger', 'Cet email est celui du propriétaire : il fait déjà partie de l\'équipe.');
      return;
    }

    if (isEmailTaken(email, this.members.map((member) => member.user.email))) {
      this.setNotice('danger', 'Ce membre fait déjà partie de l\'équipe.');
      return;
    }

    if (this.isDemoMode()) {
      const member: Member = {
        id: `demo-member-${Date.now()}`,
        role: this.memberForm.role,
        createdAt: new Date().toISOString(),
        user: {
          id: `demo-user-${Date.now()}`,
          name: email.split('@')[0] || 'Membre',
          email,
          role: 'USER',
        },
      };

      this.members = [...this.members, member];
      this.memberForm.email = '';
      this.setNotice('success', 'Membre ajouté.');
      return;
    }

    this.busyAction = 'member';
    this.api
      .addMember(this.activeShopId, { email, role: this.memberForm.role })
      .pipe(this.settle())
      .subscribe({
        next: ({ membership }) => {
          this.members = [...this.members, membership];
          this.memberForm.email = '';
          this.setNotice('success', 'Membre ajouté.');
        },
        error: (error: unknown) => this.setNotice('danger', this.api.extractMessage(error)),
      });
  }

  updateMemberRole(member: Member, role: string): void {
    if (role !== 'MANAGER' && role !== 'STAFF') {
      return;
    }

    if (this.isDemoMode()) {
      this.members = this.members.map((item) =>
        item.id === member.id ? { ...item, role } : item,
      );
      this.setNotice('success', 'Rôle mis à jour.');
      return;
    }

    this.busyAction = member.id;
    this.api
      .updateMemberRole(this.activeShopId, member.id, role)
      .pipe(this.settle())
      .subscribe({
        next: ({ membership }) => {
          this.members = this.members.map((item) => (item.id === member.id ? membership : item));
          this.setNotice('success', 'Rôle mis à jour.');
        },
        error: (error: unknown) => this.setNotice('danger', this.api.extractMessage(error)),
      });
  }

  removeMember(member: Member): void {
    this.pendingConfirm = null;

    if (member.role === 'OWNER') {
      this.setNotice('danger', 'OWNER ne peut pas être retiré.');
      return;
    }

    if (this.isDemoMode()) {
      this.members = this.members.filter((item) => item.id !== member.id);
      this.setNotice('success', 'Membre retiré.');
      return;
    }

    this.busyAction = member.id;
    this.api
      .removeMember(this.activeShopId, member.id)
      .pipe(this.settle())
      .subscribe({
        next: () => {
          this.members = this.members.filter((item) => item.id !== member.id);
          this.setNotice('success', 'Membre retiré.');
        },
        error: (error: unknown) => this.setNotice('danger', this.api.extractMessage(error)),
      });
  }

  logout(): void {
    this.session.clear();
    this.router.navigate(['/auth']);
  }

  statTiles(): { label: string; value: string; caption: string }[] {
    const stats = this.stats ?? this.emptyStats();

    return [
      {
        label: 'Clients',
        value: String(stats.totalCustomers),
        caption: 'inscrits',
      },
      {
        label: 'Points actifs',
        value: this.formatInteger(stats.activePointsBalance),
        caption: 'en circulation',
      },
      {
        label: 'Gagnés',
        value: this.formatInteger(stats.totalPointsEarned),
        caption: 'points émis',
      },
      {
        label: 'Utilisés',
        value: this.formatInteger(stats.totalPointsRedeemed),
        caption: 'points repris',
      },
    ];
  }

  customerName(customer?: Pick<Customer, 'name' | 'phone'> | null): string {
    if (!customer) {
      return 'Client';
    }

    return customer.name?.trim() || formatPhone(customer.phone);
  }

  productName(product?: Pick<Product, 'name'> | null): string {
    return product?.name ?? 'Opération manuelle';
  }

  formatMoney(value: number | string): string {
    const amount = Number(value);

    if (!Number.isFinite(amount)) {
      return `${value} MAD`;
    }

    return `${amount.toFixed(2)} MAD`;
  }

  formatInteger(value: number): string {
    return new Intl.NumberFormat('fr-FR').format(value);
  }

  formatDate(value?: string): string {
    if (!value) {
      return '-';
    }

    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(value));
  }

  private loadShopData(): void {
    if (!this.activeShopId) {
      return;
    }

    this.loading = true;
    this.notice = null;

    forkJoin({
      stats: this.api.getDashboardStats(this.activeShopId),
      customers: this.api.getCustomers(this.activeShopId),
      products: this.api.getProducts(this.activeShopId),
      transactions: this.api.getTransactions(this.activeShopId),
      members: this.api.getMembers(this.activeShopId),
    })
      .pipe(this.settle('loading'))
      .subscribe({
        next: ({ stats, customers, products, transactions, members }) => {
          this.stats = stats.stats;
          this.customers = customers.customers;
          this.products = products.products;
          this.transactions = transactions.transactions;
          this.members = members.members;
          this.primeForms();
        },
        error: (error: unknown) => {
          this.setNotice('danger', this.api.extractMessage(error));
        },
      });
  }

  private loadDemoWorkspace(message?: string): void {
    const now = Date.now();
    const createdAt = (hoursAgo: number) => new Date(now - hoursAgo * 60 * 60 * 1000).toISOString();

    const customers: Customer[] = [
      { id: 'demo-customer-1', name: 'Amina Benali', phone: '+212 600 111 222', pointsBalance: 168, createdAt: createdAt(72) },
      { id: 'demo-customer-2', name: 'Youssef Alaoui', phone: '+212 600 333 444', pointsBalance: 84, createdAt: createdAt(48) },
      { id: 'demo-customer-3', name: 'Sarah Idrissi', phone: '+212 600 555 666', pointsBalance: 212, createdAt: createdAt(12) },
    ];

    const products: Product[] = [
      { id: 'demo-product-1', name: 'Espresso', description: 'Shot intense', price: 18, imageUrl: null, pointsReward: 8, isActive: true, createdAt: createdAt(90) },
      { id: 'demo-product-2', name: 'Latte', description: 'Café au lait', price: 28, imageUrl: null, pointsReward: 12, isActive: true, createdAt: createdAt(60) },
      { id: 'demo-product-3', name: 'Croissant', description: 'Viennoiserie du matin', price: 15, imageUrl: null, pointsReward: 6, isActive: true, createdAt: createdAt(24) },
    ];

    this.dataMode = 'demo';
    this.shops = [
      {
        id: 'demo-shop',
        name: 'No9ta Café',
        slug: 'no9ta-cafe',
        phone: '+212 522 000 000',
        address: 'Casablanca',
        role: 'OWNER',
        createdAt: createdAt(160),
      },
    ];
    this.activeShopId = 'demo-shop';
    this.customers = customers;
    this.products = products;
    this.transactions = [
      this.buildTransaction('EARN', 12, customers[0], products[1], 'Produit : Latte', createdAt(2)),
      this.buildTransaction('REDEEM', -30, customers[1], null, 'Boisson offerte', createdAt(5)),
      this.buildTransaction('EARN', 8, customers[2], products[0], 'Produit : Espresso', createdAt(9)),
    ];
    this.members = [
      {
        id: 'demo-member-1',
        role: 'OWNER',
        createdAt: createdAt(160),
        user: {
          id: 'demo-user-owner',
          name: this.currentUserName,
          email: this.session.user()?.email ?? 'demo@no9ta.local',
          role: 'USER',
        },
      },
      {
        id: 'demo-member-2',
        role: 'STAFF',
        createdAt: createdAt(40),
        user: {
          id: 'demo-user-staff',
          name: 'Nora Service',
          email: 'nora@no9ta.local',
          role: 'USER',
        },
      },
    ];
    this.loading = false;
    this.primeForms();
    this.refreshStatsFromLocal();

    if (message) {
      this.setNotice('info', message);
    }
  }

  private primeForms(): void {
    this.earnForm.customerId = this.earnForm.customerId || this.customers[0]?.id || '';
    this.earnForm.productId = this.earnForm.productId || this.products[0]?.id || '';
    this.redeemForm.customerId = this.redeemForm.customerId || this.customers[0]?.id || '';
  }

  private buildTransaction(
    type: 'EARN' | 'REDEEM',
    points: number,
    customer: Customer,
    product: Product | null,
    note: string,
    createdAt = new Date().toISOString(),
  ): PointTransaction {
    return {
      id: `demo-transaction-${Date.now()}-${Math.abs(points)}`,
      type,
      points,
      note,
      createdAt,
      customer: {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
      },
      product: product ? { id: product.id, name: product.name } : null,
    };
  }

  private replaceCustomer(customer: Customer): void {
    this.customers = this.customers.map((item) => (item.id === customer.id ? customer : item));
  }

  private refreshStatsFromLocal(): void {
    const earned = this.transactions
      .filter((transaction) => transaction.type === 'EARN')
      .reduce((sum, transaction) => sum + Math.max(transaction.points, 0), 0);

    const redeemed = this.transactions
      .filter((transaction) => transaction.type === 'REDEEM')
      .reduce((sum, transaction) => sum + Math.abs(transaction.points), 0);

    this.stats = {
      totalCustomers: this.customers.length,
      totalProducts: this.products.length,
      totalPointsEarned: earned,
      totalPointsRedeemed: redeemed,
      activePointsBalance: this.customers.reduce((sum, customer) => sum + customer.pointsBalance, 0),
      totalTransactions: this.transactions.length,
    };

    this.primeForms();
  }

  private resetShopForm(): void {
    this.shopForm = { name: '', phone: '', address: '' };
  }

  private resetCustomerForm(): void {
    this.customerForm = { name: '', phone: '' };
  }

  private resetProductForm(): void {
    this.productForm = {
      name: '',
      description: '',
      price: null,
      pointsReward: 0,
      imageFile: null,
      previewUrl: '',
    };

    // ngModel does not drive file inputs: clear the selected file name by hand.
    if (this.productImageInput) {
      this.productImageInput.nativeElement.value = '';
    }
  }

  /**
   * Ends an HTTP call: clears the busy flag (or the loading flag) and refreshes the view.
   * The app runs without zone.js, so HTTP callbacks do not trigger change detection alone.
   */
  private settle<T>(flag: 'busy' | 'loading' = 'busy'): MonoTypeOperatorFunction<T> {
    return finalize(() => {
      if (flag === 'loading') {
        this.loading = false;
      } else {
        this.busyAction = '';
      }

      this.cdr.markForCheck();
    });
  }

  private setNotice(tone: NoticeTone, text: string): void {
    clearTimeout(this.noticeTimer);
    this.notice = { tone, text };

    if (tone === 'success' && this.browser) {
      const shown = this.notice;
      this.noticeTimer = setTimeout(() => {
        if (this.notice === shown) {
          this.notice = null;
          this.cdr.markForCheck();
        }
      }, SUCCESS_NOTICE_DURATION);
    }
  }

  private clearNotice(): void {
    clearTimeout(this.noticeTimer);
    this.notice = null;
  }

  private isDemoMode(): boolean {
    return this.dataMode === 'demo' || this.session.demoMode();
  }

  private emptyStats(): DashboardStats {
    return {
      totalCustomers: 0,
      totalProducts: 0,
      totalPointsEarned: 0,
      totalPointsRedeemed: 0,
      activePointsBalance: 0,
      totalTransactions: 0,
    };
  }

  private slugify(value: string): string {
    return (
      value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'coffee-shop'
    );
  }
}
