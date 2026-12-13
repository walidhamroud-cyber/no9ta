import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  OnInit,
  ViewChild,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Observable, Subject, catchError, debounceTime, map, of, switchMap, tap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import type { Customer } from '../../core/no9ta.models';
import { formatPhone } from '../../core/validators';

/** Search function: the caller decides between the API and a local filter. */
export type CustomerSearchFn = (term: string) => Observable<Customer[]>;

let nextPickerId = 0;

/**
 * Cashier customer search (combobox): type part of the phone or name, pick a
 * result with the arrows + Enter or a tap. Once chosen, the customer is shown
 * as a card with a "Changer" button.
 */
@Component({
  selector: 'app-customer-picker',
  standalone: true,
  templateUrl: './customer-picker.html',
  styleUrl: './customer-picker.scss',
})
export class CustomerPicker implements OnInit {
  readonly label = input('Client');
  readonly search = input.required<CustomerSearchFn>();
  /** Customer currently chosen (owned by the parent). */
  readonly selected = input<Customer | null>(null);
  /** Debounce before searching, in ms (0 for a local search). */
  readonly debounce = input(200);

  readonly selectedChange = output<Customer | null>();
  /** "Ajouter ce client": emits what was typed (phone or name). */
  readonly addCustomer = output<string>();

  @ViewChild('searchInput') private searchInput?: ElementRef<HTMLInputElement>;

  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly terms = new Subject<string>();

  readonly id = `customer-picker-${nextPickerId++}`;
  readonly term = signal('');
  readonly results = signal<Customer[]>([]);
  readonly activeIndex = signal(-1);
  readonly searching = signal(false);
  readonly failed = signal(false);
  /** True once the current term has been searched (to tell "no result" from "not searched yet"). */
  readonly searched = signal(false);
  readonly open = signal(false);

  readonly activeOptionId = computed(() =>
    this.activeIndex() >= 0 ? `${this.id}-option-${this.activeIndex()}` : null,
  );

  readonly formatPhone = formatPhone;

  ngOnInit(): void {
    this.terms
      .pipe(
        tap(() => {
          this.searching.set(true);
          this.failed.set(false);
        }),
        debounceTime(this.debounce()),
        switchMap((term) =>
          term.trim()
            ? this.search()(term).pipe(
                map((customers) => ({ term, customers, failed: false })),
                catchError(() => of({ term, customers: [] as Customer[], failed: true })),
              )
            : of({ term, customers: [] as Customer[], failed: false }),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ term, customers, failed }) => {
        if (term !== this.term()) {
          return;
        }

        this.results.set(customers);
        this.failed.set(failed);
        this.searching.set(false);
        this.searched.set(Boolean(term.trim()));
        this.activeIndex.set(customers.length > 0 ? 0 : -1);
      });
  }

  onInput(value: string): void {
    this.term.set(value);
    this.open.set(true);
    this.searched.set(false);

    if (!value.trim()) {
      this.results.set([]);
      this.activeIndex.set(-1);
    }

    this.terms.next(value);
  }

  onKeydown(event: KeyboardEvent): void {
    const count = this.results().length;

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.open.set(true);
        if (count > 0) {
          this.activeIndex.set((this.activeIndex() + 1) % count);
        }
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (count > 0) {
          this.activeIndex.set(this.activeIndex() <= 0 ? count - 1 : this.activeIndex() - 1);
        }
        break;
      case 'Enter': {
        // Never submit the surrounding form from the search field.
        event.preventDefault();
        const customer = this.results()[this.activeIndex()];
        if (customer && this.open()) {
          this.choose(customer);
        }
        break;
      }
      case 'Escape':
        this.open.set(false);
        break;
    }
  }

  choose(customer: Customer): void {
    this.selectedChange.emit(customer);
    this.reset();
  }

  change(): void {
    this.selectedChange.emit(null);
    this.reset();
    this.focusSearch();
  }

  /**
   * Puts the cursor in the search field. Called by the parent right after it
   * cleared the selection: the field only exists after the next render.
   */
  focusSearch(): void {
    afterNextRender(() => this.searchInput?.nativeElement.focus(), { injector: this.injector });
  }

  requestAdd(): void {
    this.addCustomer.emit(this.term().trim());
  }

  /** Close the list when the focus leaves the field (a tap on a result is a mousedown first). */
  onBlur(): void {
    setTimeout(() => this.open.set(false), 150);
  }

  displayName(customer: Customer): string {
    return customer.name?.trim() || 'Client sans nom';
  }

  private reset(): void {
    this.term.set('');
    this.results.set([]);
    this.activeIndex.set(-1);
    this.searched.set(false);
    this.open.set(false);
  }
}
