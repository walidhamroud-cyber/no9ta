import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import type { Customer } from '../../core/no9ta.models';
import { filterCustomers } from '../../core/validators';
import { CustomerPicker } from './customer-picker';

const customers: Customer[] = [
  { id: 'c1', name: 'Amina Benali', phone: '+212600111222', pointsBalance: 168 },
  { id: 'c2', name: null, phone: '+212712341222', pointsBalance: 4 },
  { id: 'c3', name: 'Youssef Alaoui', phone: '+212600333444', pointsBalance: 84 },
];

@Component({
  standalone: true,
  imports: [CustomerPicker],
  template: `
    <app-customer-picker
      [search]="search"
      [selected]="selected()"
      [debounce]="0"
      (selectedChange)="selected.set($event)"
      (addCustomer)="added.push($event)"
    />
  `,
})
class Host {
  readonly selected = signal<Customer | null>(null);
  readonly added: string[] = [];
  readonly search = (term: string) => of(filterCustomers(customers, term));
}

async function setup() {
  await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
  const fixture = TestBed.createComponent(Host);
  fixture.autoDetectChanges();
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  const input = () => root.querySelector<HTMLInputElement>('input[role="combobox"]')!;

  const type = async (value: string) => {
    input().value = value;
    input().dispatchEvent(new Event('input'));
    await new Promise((resolve) => setTimeout(resolve, 10));
    await fixture.whenStable();
  };

  const key = async (name: string) => {
    input().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
    await fixture.whenStable();
  };

  const options = () => Array.from(root.querySelectorAll<HTMLElement>('[role="option"]'));

  return { fixture, root, host: fixture.componentInstance, input, type, key, options };
}

describe('CustomerPicker', () => {
  it('shows matching customers as you type (last digits of the phone)', async () => {
    const { type, options } = await setup();
    await type('1222');
    const rows = options().map((option) => ({
      name: option.querySelector('strong')?.textContent?.trim(),
      phone: option.querySelector('small')?.textContent?.trim(),
      balance: option.querySelector('b')?.textContent?.trim(),
    }));
    expect(rows).toEqual([
      { name: 'Amina Benali', phone: '+212 600 111 222', balance: '168 pts' },
      { name: 'Client sans nom', phone: '+212 712 341 222', balance: '4 pts' },
    ]);
  });

  it('can be used with the keyboard: arrows + Enter select a customer', async () => {
    const { type, key, options, host, root, input } = await setup();
    await type('1222');
    expect(input().getAttribute('aria-activedescendant')).toBe(options()[0]!.id);

    await key('ArrowDown');
    expect(options()[1]!.getAttribute('aria-selected')).toBe('true');
    await key('ArrowDown');
    expect(options()[0]!.getAttribute('aria-selected')).toBe('true');
    await key('ArrowUp');
    await key('Enter');

    expect(host.selected()?.id).toBe('c2');
    // The chosen customer is shown clearly: name, phone, balance, and a "Changer" button.
    const card = root.querySelector('.picked-customer')!.textContent!.replace(/\s+/g, ' ');
    expect(card).toContain('Client sans nom');
    expect(card).toContain('+212 712 341 222');
    expect(card).toContain('4 pts');
  });

  it('selects with a tap and lets the cashier change the customer', async () => {
    const { fixture, type, options, host, root } = await setup();
    await type('alaoui');
    options()[0]!.click();
    await fixture.whenStable();
    expect(host.selected()?.id).toBe('c3');

    root.querySelector<HTMLButtonElement>('.picked-customer button')!.click();
    await fixture.whenStable();
    expect(host.selected()).toBeNull();
    expect(root.querySelector('input[role="combobox"]')).toBeTruthy();
  });

  it('offers "Ajouter ce client" with what was typed when nothing matches', async () => {
    const { fixture, type, options, host, root } = await setup();
    await type('0699 88 77');
    expect(options().length).toBe(0);
    expect(root.textContent).toContain('Aucun client ne correspond');

    const add = Array.from(root.querySelectorAll('button')).find((button) => button.textContent?.includes('Ajouter ce client'))!;
    add.click();
    await fixture.whenStable();
    expect(host.added).toEqual(['0699 88 77']);
  });

  it('Enter in the search field never submits the surrounding form', async () => {
    const { type, input } = await setup();
    await type('zzz');
    const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    input().dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });
});
