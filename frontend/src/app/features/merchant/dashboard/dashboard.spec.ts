import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { SessionService } from '../../../core/session.service';
import { Dashboard } from './dashboard';

/** Dashboard in demo mode (no backend), as the cashier sees it. */
async function setup() {
  await TestBed.configureTestingModule({
    imports: [Dashboard],
    providers: [provideRouter([]), provideHttpClient()],
  }).compileComponents();

  // Demo session (no backend); storage errors are ignored by the service.
  TestBed.inject(SessionService).startDemoSession();

  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  const fixture = TestBed.createComponent(Dashboard);
  fixture.autoDetectChanges();
  await fixture.whenStable();

  const root = fixture.nativeElement as HTMLElement;
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    await fixture.whenStable();
  };
  const button = (label: RegExp, scope: ParentNode = root) =>
    Array.from(scope.querySelectorAll('button')).find((item) => label.test(item.textContent?.trim() ?? ''))!;
  const pickers = () => Array.from(root.querySelectorAll('app-customer-picker'));
  const searchIn = (picker: Element) => picker.querySelector<HTMLInputElement>('input[role="combobox"]');

  /** Types in a cashier search and picks the first result with Enter. */
  const pick = async (picker: Element, term: string) => {
    const input = searchIn(picker)!;
    input.value = term;
    input.dispatchEvent(new Event('input'));
    await new Promise((resolve) => setTimeout(resolve, 250));
    await fixture.whenStable();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await settle();
  };

  return { fixture, root, component: fixture.componentInstance, scrollTo, settle, button, pickers, searchIn, pick };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Dashboard tabs', () => {
  it('scrolls back to the top when another tab is chosen', async () => {
    const { root, button, scrollTo, settle } = await setup();
    const nav = root.querySelector('.side-nav')!;

    button(/Clients/, nav).click();
    await settle();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ top: 0 }));

    // Back to "Vue globale": top of the page again, so the cashier is on screen.
    button(/Vue globale/, nav).click();
    await settle();
    expect(scrollTo).toHaveBeenCalledTimes(2);
    expect(root.textContent).toContain('Ajouter des points');
  });

  it('does not scroll when the current tab is clicked again', async () => {
    const { root, button, scrollTo, settle } = await setup();
    button(/Vue globale/, root.querySelector('.side-nav')!).click();
    await settle();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('marks the active tab', async () => {
    const { root, button, settle } = await setup();
    const nav = root.querySelector('.side-nav')!;
    button(/Produits/, nav).click();
    await settle();
    expect(nav.querySelector('button.is-active')?.textContent).toContain('Produits');
  });
});

describe('Dashboard cashier', () => {
  it('after "Valider les points": confirms, clears the customer and puts the cursor back in the search', async () => {
    const { root, component, button, pickers, searchIn, pick, settle } = await setup();
    const [earn] = pickers();

    await pick(earn!, '1222');
    expect(component.earnCustomer?.name).toBe('Amina Benali');

    button(/^Valider les points$/).click();
    await settle();

    expect(component.earnCustomer).toBeNull();
    expect(earn!.querySelector('.picked-customer')).toBeNull();
    expect(document.activeElement).toBe(searchIn(earn!));
    // The confirmation still says who was credited and the new balance.
    expect(root.querySelector('.notice')?.textContent).toContain('8 points ajoutés : Amina Benali, nouveau solde 176 pts.');
    // The "Valider" button is disabled until a customer is chosen again.
    expect(button(/^Valider les points$/).disabled).toBe(true);
    expect(component.customers.find((customer) => customer.id === 'demo-customer-1')?.pointsBalance).toBe(176);
  });

  it('after "Utiliser": confirms, clears the customer and puts the cursor back in the search', async () => {
    const { root, component, button, pickers, searchIn, pick, settle } = await setup();
    const redeem = pickers()[1]!;

    await pick(redeem, 'Sarah');
    expect(component.redeemCustomer?.name).toBe('Sarah Idrissi');

    button(/^Utiliser$/).click();
    await settle();

    expect(component.redeemCustomer).toBeNull();
    expect(document.activeElement).toBe(searchIn(redeem));
    expect(root.querySelector('.notice')?.textContent).toContain('25 points utilisés : Sarah Idrissi, nouveau solde 187 pts.');
    expect(button(/^Utiliser$/).disabled).toBe(true);
  });

  it('only clears the panel that was used', async () => {
    const { component, button, pickers, pick, settle } = await setup();
    const [earn, redeem] = pickers();

    await pick(redeem!, 'Youssef');
    await pick(earn!, 'Amina');
    button(/^Valider les points$/).click();
    await settle();

    expect(component.earnCustomer).toBeNull();
    expect(component.redeemCustomer?.name).toBe('Youssef Alaoui');
  });

  it('a failed operation keeps the customer selected', async () => {
    const { root, component, button, pickers, pick, settle } = await setup();
    const redeem = pickers()[1]!;
    await pick(redeem, 'Youssef');
    component.redeemForm.points = 5000;
    button(/^Utiliser$/).click();
    await settle();

    expect(root.querySelector('.notice')?.textContent).toContain('Solde client insuffisant');
    expect(component.redeemCustomer?.name).toBe('Youssef Alaoui');
  });
});
