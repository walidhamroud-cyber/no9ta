import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  Injector,
  ViewChild,
  afterNextRender,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MonoTypeOperatorFunction, Observable, finalize, forkJoin, map, of } from 'rxjs';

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
  filterCustomers,
  formatPhone,
  isEmailTaken,
  isPhoneTaken,
  isValidEmail,
  looksLikePhone,
  normalizeEmail,
  normalizeMoroccanPhone,
  roleLabel,
} from '../../../core/validators';
import { CustomerPicker } from '../../../shared/customer-picker/customer-picker';
import { No9taLogo } from '../../../shared/no9ta-logo/no9ta-logo';

type CashierSide = 'earn' | 'redeem';

const INVALID_PHONE_MESSAGE =
  'Téléphone invalide : utilise un mobile marocain (+212 6XX XXX XXX, +212 7..., 06... ou 07...).';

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
  imports: [CommonModule, FormsModule, No9taLogo, CustomerPicker],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard implements OnInit, AfterViewInit, OnDestroy {
  readonly session = inject(SessionService);

  private readonly api = inject(No9taApiService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly injector = inject(Injector);
  private readonly browser = isPlatformBrowser(this.platformId);

  @ViewChild('productImageInput') private productImageInput?: ElementRef<HTMLInputElement>;
  @ViewChild('productFormPanel') private productFormPanel?: ElementRef<HTMLElement>;
  @ViewChild('customerPhoneInput') private customerPhoneInput?: ElementRef<HTMLInputElement>;
  @ViewChild('customerNameInput') private customerNameInput?: ElementRef<HTMLInputElement>;
  @ViewChild('earnPicker') private earnPicker?: CustomerPicker;
  @ViewChild('redeemPicker') private redeemPicker?: CustomerPicker;
  @ViewChild('sideNav') private sideNav?: ElementRef<HTMLElement>;

  /** Phone tab bar: fades show that more tabs are hidden on that side. */
  navFadeLeft = false;
  navFadeRight = false;

  private noticeTimer: ReturnType<typeof setTimeout> | undefined;

  readonly maxNameLength = MAX_NAME_LENGTH;
  readonly maxPointsPerProduct = MAX_POINTS_PER_PRODUCT;
  readonly formatPhone = formatPhone;
  readonly roleLabel = roleLabel;

  /** Customers chosen in the two cashier panels. */
  earnCustomer: Customer | null = null;
  redeemCustomer: Customer | null = null;
  /** Set when "Ajouter ce client" was used from a cashier panel: the new customer is selected there. */
  private cashierAddTarget: CashierSide | null = null;

  /** Cashier search: the API in API mode (8 results max), a local filter in demo mode. */
  readonly searchCustomers = (term: string): Observable<Customer[]> =>
    this.isDemoMode()
      ? of(filterCustomers(this.customers, term))
      : this.api.searchCustomers(this.activeShopId, term).pipe(map((response) => response.customers));

  /** Customer being edited in the Clients table. */
  editingCustomerId: string | null = null;
  customerEdit = { name: '', phone: '' };

  /** Product loaded in the product form for editing (null: the form creates a product). */
  editingProductId: string | null = null;

  archivedProducts: Product[] = [];
  archivedLoaded = false;
  archivedLoading = false;
  archivedOpen = false;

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
    productId: '',
  };

  redeemForm = {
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

  ngAfterViewInit(): void {
    if (this.browser) {
      setTimeout(() => this.updateNavFades());
    }
  }

  ngOnDestroy(): void {
    clearTimeout(this.noticeTimer);
  }

  setTab(tab: DashboardTab): void {
    const changed = tab !== this.activeTab;

    this.activeTab = tab;
    this.clearNotice();
    this.pendingConfirm = null;
    this.cashierAddTarget = null;
    this.editingCustomerId = null;

    if (changed && this.browser) {
      // A new tab starts at the top: coming back to "Vue globale" from the bottom
      // of the customer list must show the cashier.
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      this.revealActiveTab();
    }
  }

  /** Scrolls the tab bar (phone) so the active tab is fully visible, then updates the fades. */
  revealActiveTab(): void {
    const nav = this.sideNav?.nativeElement;

    if (!nav) {
      return;
    }

    const index = this.navItems.findIndex((item) => item.id === this.activeTab);
    const button = nav.querySelectorAll<HTMLElement>('button')[index];

    if (button && nav.scrollWidth > nav.clientWidth) {
      const margin = 24; // keep clear of the fade
      const left = button.offsetLeft - nav.offsetLeft;
      const right = left + button.offsetWidth;

      if (left - margin < nav.scrollLeft) {
        nav.scrollLeft = Math.max(0, left - margin);
      } else if (right + margin > nav.scrollLeft + nav.clientWidth) {
        nav.scrollLeft = right + margin - nav.clientWidth;
      }
    }

    this.updateNavFades();
  }

  updateNavFades(): void {
    const nav = this.sideNav?.nativeElement;

    if (!nav) {
      return;
    }

    this.navFadeLeft = nav.scrollLeft > 2;
    this.navFadeRight = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 2;
    this.cdr.markForCheck();
  }

  selectCashierCustomer(side: CashierSide, customer: Customer | null): void {
    if (side === 'earn') {
      this.earnCustomer = customer;
    } else {
      this.redeemCustomer = customer;
    }
  }

  /**
   * "Ajouter ce client" from a cashier search: open the Clients form with what
   * was typed (phone or name); once created, the customer is selected back in
   * the cashier panel.
   */
  addCustomerFromCashier(side: CashierSide, term: string): void {
    this.setTab('customers');
    this.cashierAddTarget = side;
    this.customerForm = looksLikePhone(term) ? { name: '', phone: term } : { name: term, phone: '' };
    this.setNotice('info', 'Complète la fiche puis valide : le client sera sélectionné à la caisse.');

    if (this.browser) {
      // Phone already typed at the cashier: the name is what is left to fill.
      // The Clients form only exists after the next render.
      afterNextRender(() => (this.customerForm.phone ? this.customerNameInput : this.customerPhoneInput)?.nativeElement.focus(), {
        injector: this.injector,
      });
    }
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
    this.earnCustomer = null;
    this.redeemCustomer = null;
    this.cancelEditProduct();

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

  /**
   * Same rules for creating and editing a customer: Moroccan mobile, name of
   * 80 characters max, phone not used by another customer of the shop.
   * Returns the cleaned values, or null after showing the error.
   */
  private validateCustomer(
    rawName: string,
    rawPhone: string,
    excludeCustomerId?: string,
  ): { name: string; phone: string } | null {
    const name = rawName.trim();

    if (!this.activeShopId || !rawPhone.trim()) {
      this.setNotice('danger', 'Le téléphone client est requis.');
      return null;
    }

    const phone = normalizeMoroccanPhone(rawPhone);

    if (!phone) {
      this.setNotice('danger', INVALID_PHONE_MESSAGE);
      return null;
    }

    if (name.length > MAX_NAME_LENGTH) {
      this.setNotice('danger', `Le nom ne doit pas dépasser ${MAX_NAME_LENGTH} caractères.`);
      return null;
    }

    const otherPhones = this.customers
      .filter((customer) => customer.id !== excludeCustomerId)
      .map((customer) => customer.phone);

    if (isPhoneTaken(phone, otherPhones)) {
      this.setNotice('danger', 'Ce téléphone est déjà utilisé par un autre client.');
      return null;
    }

    return { name, phone };
  }

  createCustomer(): void {
    const values = this.validateCustomer(this.customerForm.name, this.customerForm.phone);

    if (!values) {
      return;
    }

    if (this.isDemoMode()) {
      this.customerCreated({
        id: `demo-customer-${Date.now()}`,
        name: values.name || null,
        phone: values.phone,
        pointsBalance: 0,
        createdAt: new Date().toISOString(),
      });
      return;
    }

    this.busyAction = 'customer';
    this.api
      .createCustomer(this.activeShopId, values)
      .pipe(this.settle())
      .subscribe({
        next: ({ customer }) => this.customerCreated(customer),
        error: (error: unknown) => this.setNotice('danger', this.api.extractMessage(error)),
      });
  }

  private customerCreated(customer: Customer): void {
    this.customers = [customer, ...this.customers];
    this.resetCustomerForm();
    this.refreshStatsFromLocal();

    const target = this.cashierAddTarget;

    if (target) {
      // Back to the cashier with the new customer selected.
      this.setTab('overview');
      this.selectCashierCustomer(target, customer);
      this.setNotice('success', 'Client ajouté et sélectionné.');
      return;
    }

    this.setNotice('success', 'Client ajouté.');
  }

  startEditCustomer(customer: Customer): void {
    this.editingCustomerId = customer.id;
    this.customerEdit = { name: customer.name ?? '', phone: formatPhone(customer.phone) };
    this.clearNotice();
  }

  cancelEditCustomer(): void {
    this.editingCustomerId = null;
  }

  saveCustomer(customer: Customer): void {
    const values = this.validateCustomer(this.customerEdit.name, this.customerEdit.phone, customer.id);

    if (!values) {
      return;
    }

    if (values.phone === customer.phone && values.name === (customer.name ?? '')) {
      this.editingCustomerId = null;
      return;
    }

    if (this.isDemoMode()) {
      this.customerUpdated({ ...customer, name: values.name || null, phone: values.phone });
      return;
    }

    this.busyAction = `customer-${customer.id}`;
    // A previous error must not stay on screen while the new attempt is running.
    this.clearNotice();
    this.api
      .updateCustomer(this.activeShopId, customer.id, values)
      .pipe(this.settle())
      .subscribe({
        next: ({ customer: updated }) => this.customerUpdated(updated),
        error: (error: unknown) => this.setNotice('danger', this.api.extractMessage(error)),
      });
  }

  private customerUpdated(customer: Customer): void {
    this.replaceCustomer(customer);
    // Keep the names shown in the history in step.
    this.transactions = this.transactions.map((transaction) =>
      transaction.customer?.id === customer.id
        ? { ...transaction, customer: { id: customer.id, name: customer.name, phone: customer.phone } }
        : transaction,
    );
    this.editingCustomerId = null;
    this.setNotice('success', 'Client modifié.');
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

  /** Same rules for creating and editing a product. Returns null after showing the error. */
  private validateProductForm(): { name: string; description: string; price: number; pointsReward: number } | null {
    const name = this.productForm.name.trim();
    const price = Number(this.productForm.price);
    const pointsReward = Number(this.productForm.pointsReward);

    if (!this.activeShopId || !name || this.productForm.price === null || !Number.isFinite(price) || price <= 0) {
      this.setNotice('danger', 'Nom et prix produit sont requis.');
      return null;
    }

    if (!Number.isInteger(pointsReward) || pointsReward < 0 || pointsReward > MAX_POINTS_PER_PRODUCT) {
      this.setNotice('danger', `Les points doivent être un entier entre 0 et ${MAX_POINTS_PER_PRODUCT}.`);
      return null;
    }

    return { name, description: this.productForm.description.trim(), price, pointsReward };
  }

  submitProduct(): void {
    if (this.editingProductId) {
      this.saveProduct();
    } else {
      this.createProduct();
    }
  }

  /** Loads a product in the form; the image stays unless a new one is chosen. */
  startEditProduct(product: Product): void {
    this.resetProductForm();
    this.editingProductId = product.id;
    this.productForm = {
      name: product.name,
      description: product.description ?? '',
      price: Number(product.price),
      pointsReward: product.pointsReward,
      imageFile: null,
      previewUrl: product.imageUrl ?? '',
    };
    this.pendingConfirm = null;
    this.clearNotice();

    // On a phone the form is above the list: bring it into view.
    if (this.browser) {
      setTimeout(() => this.productFormPanel?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }

  cancelEditProduct(): void {
    if (this.editingProductId) {
      this.resetProductForm();
    }
  }

  saveProduct(): void {
    const productId = this.editingProductId;
    const values = this.validateProductForm();

    if (!productId || !values) {
      return;
    }

    if (!this.canManageProducts) {
      this.setNotice('danger', 'Rôle insuffisant pour modifier les produits.');
      return;
    }

    if (this.isDemoMode()) {
      const current = this.products.find((product) => product.id === productId);

      if (current) {
        this.productSaved({
          ...current,
          ...values,
          description: values.description || null,
          imageUrl: this.productForm.imageFile ? this.productForm.previewUrl : current.imageUrl,
        });
      }
      return;
    }

    this.busyAction = 'product';
    this.api
      .updateProduct(this.activeShopId, productId, values, this.productForm.imageFile)
      .pipe(this.settle())
      .subscribe({
        next: ({ product }) => this.productSaved(product),
        error: (error: unknown) => this.setNotice('danger', this.api.extractMessage(error)),
      });
  }

  private productSaved(product: Product): void {
    this.products = this.products.map((item) => (item.id === product.id ? { ...item, ...product } : item));
    this.resetProductForm();
    this.setNotice('success', 'Produit modifié.');
  }

  /** Opening the "Produits archivés" section loads the list once (API mode). */
  toggleArchived(event: Event): void {
    this.archivedOpen = (event.target as HTMLDetailsElement).open;

    if (this.archivedOpen) {
      this.loadArchivedProducts();
    }
  }

  private loadArchivedProducts(): void {
    if (this.archivedLoaded || this.archivedLoading || this.isDemoMode() || !this.canManageProducts) {
      return;
    }

    this.archivedLoading = true;
    this.api
      .getArchivedProducts(this.activeShopId)
      .pipe(
        finalize(() => {
          this.archivedLoading = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: ({ products }) => {
          this.archivedProducts = products;
          this.archivedLoaded = true;
        },
        error: (error: unknown) => this.setNotice('danger', this.api.extractMessage(error)),
      });
  }

  restoreProduct(product: Product): void {
    if (!this.canManageProducts) {
      this.setNotice('danger', 'Rôle insuffisant pour modifier les produits.');
      return;
    }

    const restored = (updated: Product) => {
      this.archivedProducts = this.archivedProducts.filter((item) => item.id !== product.id);
      this.products = [{ ...product, ...updated, isActive: true }, ...this.products];
      this.refreshStatsFromLocal();
      this.setNotice('success', `${product.name} est de nouveau disponible.`);
    };

    if (this.isDemoMode()) {
      restored(product);
      return;
    }

    this.busyAction = `restore-${product.id}`;
    this.api
      .updateProduct(this.activeShopId, product.id, { isActive: true })
      .pipe(this.settle())
      .subscribe({
        next: ({ product: updated }) => restored(updated),
        error: (error: unknown) => this.setNotice('danger', this.api.extractMessage(error)),
      });
  }

  createProduct(): void {
    const values = this.validateProductForm();

    if (!values) {
      return;
    }

    const { name, price, pointsReward } = values;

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
      this.setNotice('danger', 'Ajoute une image pour ce produit.');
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

    const archived = () => {
      this.products = this.products.filter((item) => item.id !== product.id);

      // Keep the archived section in step when it is already loaded.
      if (this.archivedLoaded) {
        this.archivedProducts = [{ ...product, isActive: false }, ...this.archivedProducts];
      }

      if (this.editingProductId === product.id) {
        this.resetProductForm();
      }

      if (this.earnForm.productId === product.id) {
        this.earnForm.productId = '';
      }

      this.refreshStatsFromLocal();
      this.setNotice('success', 'Produit archivé.');
    };

    if (this.isDemoMode()) {
      archived();
      return;
    }

    this.busyAction = product.id;
    this.api
      .updateProduct(this.activeShopId, product.id, { isActive: false })
      .pipe(this.settle())
      .subscribe({
        next: () => archived(),
        error: (error: unknown) => this.setNotice('danger', this.api.extractMessage(error)),
      });
  }

  earnPoints(): void {
    if (!this.activeShopId || !this.earnCustomer || !this.earnForm.productId) {
      this.setNotice('danger', 'Choisis un client et un produit.');
      return;
    }

    const product = this.products.find((item) => item.id === this.earnForm.productId);
    const customer = this.earnCustomer;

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
      this.finishCashierOperation('earn', updatedCustomer, `${points} points ajoutés`);
      return;
    }

    this.busyAction = 'earn';
    this.api
      .earnPoints(this.activeShopId, {
        customerId: customer.id,
        productId: product.id,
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
          this.finishCashierOperation('earn', updatedCustomer, `${product.pointsReward} points ajoutés`);
        },
        error: (error: unknown) => this.setNotice('danger', this.api.extractMessage(error)),
      });
  }

  /**
   * After "Valider les points" / "Utiliser": the confirmation names the customer
   * and the new balance, then the panel is emptied and the cursor goes back to
   * the search, so the next customer is never credited to the previous one.
   */
  private finishCashierOperation(side: CashierSide, customer: Customer, action: string): void {
    this.setNotice(
      'success',
      `${action} : ${this.customerName(customer)}, nouveau solde ${customer.pointsBalance} pts.`,
    );
    this.selectCashierCustomer(side, null);
    (side === 'earn' ? this.earnPicker : this.redeemPicker)?.focusSearch();
  }

  redeemPoints(): void {
    const points = Number(this.redeemForm.points);

    const customer = this.redeemCustomer;

    if (!this.activeShopId || !customer) {
      this.setNotice('danger', 'Choisis un client.');
      return;
    }

    if (!Number.isInteger(points) || points <= 0) {
      this.setNotice('danger', 'Indique un nombre de points entier et positif.');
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
      this.finishCashierOperation('redeem', updatedCustomer, `${points} points utilisés`);
      return;
    }

    this.busyAction = 'redeem';
    this.api
      .redeemPoints(this.activeShopId, {
        customerId: customer.id,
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
          this.finishCashierOperation('redeem', updatedCustomer, `${points} points utilisés`);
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
      this.setNotice('danger', 'Le propriétaire ne peut pas être retiré.');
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
          // Selected customers may have changed (balance): take the fresh values.
          this.earnCustomer = this.findFresh(this.earnCustomer);
          this.redeemCustomer = this.findFresh(this.redeemCustomer);
          this.archivedProducts = [];
          this.archivedLoaded = false;
          this.primeForms();

          if (this.archivedOpen) {
            this.loadArchivedProducts();
          }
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
    this.archivedProducts = [
      { id: 'demo-product-4', name: 'Thé à la menthe', description: 'Recette de saison', price: 12, imageUrl: null, pointsReward: 5, isActive: false, createdAt: createdAt(200) },
    ];
    this.archivedLoaded = true;
    this.earnCustomer = this.findFresh(this.earnCustomer);
    this.redeemCustomer = this.findFresh(this.redeemCustomer);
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
    if (!this.products.some((product) => product.id === this.earnForm.productId)) {
      this.earnForm.productId = this.products[0]?.id ?? '';
    }
  }

  /** The same customer from the freshly loaded list (or null if they are gone). */
  private findFresh(customer: Customer | null): Customer | null {
    return customer ? (this.customers.find((item) => item.id === customer.id) ?? null) : null;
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

    // The cashier cards show the balance: keep them up to date.
    if (this.earnCustomer?.id === customer.id) {
      this.earnCustomer = customer;
    }

    if (this.redeemCustomer?.id === customer.id) {
      this.redeemCustomer = customer;
    }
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
    this.editingProductId = null;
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
