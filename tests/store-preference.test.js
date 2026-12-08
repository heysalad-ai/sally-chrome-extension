const fs = require('fs');
const path = require('path');
const SallyStores = require('../shared/store-catalog');

const root = path.join(__dirname, '..');

function memoryStorage() {
  const mem = {};
  chrome.storage.local.set.mockImplementation(async (items) => {
    Object.assign(mem, items);
  });
  chrome.storage.local.get.mockImplementation(async (keys) => {
    const names = Array.isArray(keys) ? keys : Object.keys(keys || {});
    const out = {};
    names.forEach((key) => {
      if (Object.prototype.hasOwnProperty.call(mem, key)) out[key] = mem[key];
    });
    return out;
  });
  return mem;
}

describe('store and country preference', () => {
  describe('site detection', () => {
    test('recognises US Aldi instead of the UK store', () => {
      expect(SallyStores.detectSite('https://www.aldi.us/store/aldi/storefront')).toMatchObject({
        storeId: 'aldi',
        country: 'US',
        host: 'aldi.us',
      });
      expect(SallyStores.detectSite('https://shop.aldi.us/')).toMatchObject({
        storeId: 'aldi',
        country: 'US',
      });
      expect(SallyStores.detectSite('https://www.aldi.co.uk/')).toMatchObject({
        storeId: 'aldi',
        country: 'GB',
      });
    });

    test('matches store hosts without accepting lookalike domains', () => {
      expect(SallyStores.hostnameMatches('www.tesco.com', 'tesco.com')).toBe(true);
      expect(SallyStores.hostnameMatches('tesco.com', 'tesco.com')).toBe(true);
      expect(SallyStores.hostnameMatches('secure.tesco.com', 'tesco.com')).toBe(true);
      expect(SallyStores.hostnameMatches('nottesco.com', 'tesco.com')).toBe(false);
      expect(SallyStores.hostnameMatches('tesco.com.evil.example', 'tesco.com')).toBe(false);
      expect(SallyStores.hostnameMatches('www.aldi.co.uk', 'aldi.co.uk')).toBe(true);
      expect(SallyStores.hostnameMatches('aldi.co.uk.attacker.com', 'aldi.co.uk')).toBe(false);
      expect(SallyStores.hostnameMatches('www.aldi.us', 'aldi.us')).toBe(true);
      expect(SallyStores.hostnameMatches('shop.aldi.us', 'aldi.us')).toBe(true);
      expect(SallyStores.hostnameMatches('evilaldi.us', 'aldi.us')).toBe(false);
      expect(SallyStores.detectSite('https://tesco.com.evil.example/groceries')).toBeNull();
      expect(SallyStores.detectSite('https://nottesco.com/')).toBeNull();
      expect(SallyStores.detectSite('https://aldi.co.uk.attacker.com/')).toBeNull();
    });

    test('recognises Ocado as a UK-only store', () => {
      expect(SallyStores.detectSite('https://www.ocado.com/search?q=milk')).toMatchObject({
        storeId: 'ocado',
        country: 'GB',
      });
      expect(SallyStores.countriesForStore('ocado')).toEqual(['GB']);
      expect(SallyStores.storesForCountry('US').map((store) => store.id)).toEqual(['aldi']);
      expect(SallyStores.storesForCountry('GB').map((store) => store.id)).toContain('ocado');
      expect(SallyStores.storesForCountry('GB').map((store) => store.id)).toContain('aldi');
    });
  });

  describe('shopping plan', () => {
    test('does not send a US Aldi tab to UK Aldi or Ocado when nothing is saved', () => {
      const decision = SallyStores.planShopping({
        tabUrl: 'https://www.aldi.us/store/aldi/storefront',
      });

      expect(decision).toMatchObject({
        status: 'ready',
        store: 'aldi',
        country: 'US',
        navigate: false,
        savePreference: { country: 'US', store: 'aldi' },
      });
      expect(decision.homeUrl).toBe('https://www.aldi.us/store/aldi/storefront');
      expect(decision.cartUrl).toBe('https://www.aldi.us/store/aldi/cart');
      expect(decision.homeUrl).not.toContain('aldi.co.uk');
      expect(decision.cartUrl).not.toContain('ocado.com');
    });

    test('offers to switch when the open Aldi site is a different country from the saved store', () => {
      const decision = SallyStores.planShopping({
        tabUrl: 'https://www.aldi.us/store/aldi/s?k=milk',
        requestedStore: 'aldi',
        preference: { country: 'GB', store: 'aldi' },
      });

      expect(decision.status).toBe('switch-required');
      expect(decision.navigate).toBeUndefined();
      expect(decision.homeUrl).toBeUndefined();
      expect(decision.message).toContain('aldi.us');
      expect(decision.message).toContain('Aldi (United States)');
      expect(decision.message).toContain('Aldi (United Kingdom)');
      expect(decision.message).toContain('aldi.co.uk');
      expect(decision.offer.detected).toMatchObject({ store: 'aldi', country: 'US' });
      expect(decision.offer.target).toMatchObject({
        store: 'aldi',
        country: 'GB',
        cartUrl: 'https://www.aldi.co.uk/checkout/cart',
      });
    });

    test('shops the US cart after the user accepts the switch', () => {
      const decision = SallyStores.planShopping({
        tabUrl: 'https://www.aldi.us/store/aldi/storefront',
        preference: { country: 'GB', store: 'aldi' },
        acceptOpenSite: true,
      });

      expect(decision).toMatchObject({
        status: 'ready',
        store: 'aldi',
        country: 'US',
        navigate: false,
        cartUrl: 'https://www.aldi.us/store/aldi/cart',
        savePreference: { country: 'US', store: 'aldi' },
      });
      expect(SallyStores.searchUrl('aldi', 'US', 'whole milk')).toBe(
        'https://www.aldi.us/store/aldi/s?k=whole%20milk'
      );
      expect(SallyStores.searchUrl('aldi', 'GB', 'whole milk')).toBe(
        'https://www.aldi.co.uk/search?q=whole%20milk'
      );
      expect(SallyStores.isSearchUrl('https://www.aldi.us/store/aldi/s?k=milk')).toBe(true);
      expect(SallyStores.isSearchUrl('https://www.aldi.us/store/aldi/storefront')).toBe(false);
      expect(SallyStores.isSearchUrl('https://www.ocado.com/search?q=milk')).toBe(true);
    });

    test('offers to switch when a US shopper is on Ocado', () => {
      const decision = SallyStores.planShopping({
        tabUrl: 'https://www.ocado.com/',
        preference: { country: 'US', store: 'aldi' },
      });

      expect(decision.status).toBe('switch-required');
      expect(decision.offer.detected).toMatchObject({ store: 'ocado', country: 'GB' });
      expect(decision.offer.target).toMatchObject({ store: 'aldi', country: 'US' });
      expect(decision.message).toContain('Ocado (United Kingdom)');
      expect(decision.message).toContain('Aldi (United States)');
    });

    test('keeps a matching UK Tesco tab in place', () => {
      const decision = SallyStores.planShopping({
        tabUrl: 'https://www.tesco.com/groceries/en-GB/search?query=milk',
        preference: { country: 'GB', store: 'tesco' },
      });

      expect(decision).toMatchObject({
        status: 'ready',
        store: 'tesco',
        country: 'GB',
        navigate: false,
        cartUrl: 'https://www.tesco.com/groceries/en-GB/trolley',
        savePreference: null,
      });
    });

    test('asks for a choice instead of defaulting to UK Ocado', () => {
      const decision = SallyStores.planShopping({
        tabUrl: 'https://example.com/',
      });

      expect(decision.status).toBe('needs-preference');
      expect(JSON.stringify(decision)).not.toContain('ocado.com');
    });

    test('opens the saved US store when the current tab is not a supermarket', () => {
      const decision = SallyStores.planShopping({
        tabUrl: 'https://example.com/',
        preference: { country: 'US', store: 'aldi' },
      });

      expect(decision).toMatchObject({
        status: 'ready',
        store: 'aldi',
        country: 'US',
        navigate: true,
        homeUrl: 'https://www.aldi.us/store/aldi/storefront',
      });
    });

    test('refuses to leave US Aldi for the UK Aldi site', () => {
      expect(SallyStores.shouldNavigateAway({
        currentUrl: 'https://www.aldi.us/store/aldi/storefront',
        store: 'aldi',
        country: 'GB',
        navigateToStore: true,
      })).toEqual({ navigate: false, reason: 'country-mismatch' });

      expect(SallyStores.shouldNavigateAway({
        currentUrl: 'https://www.aldi.us/store/aldi/storefront',
        store: 'aldi',
        country: 'US',
        navigateToStore: true,
      })).toEqual({ navigate: false, reason: 'already-there' });
    });
  });

  describe('cart adds for the site that is open', () => {
    test('uses the US add button on an Aldi US product card', () => {
      document.body.innerHTML = `
        <article data-testid="item-card">
          <h3>Friendly Farms Whole Milk</h3>
          <span class="price">$3.59</span>
          <button type="button" aria-label="Add note">Note</button>
          <button type="button" aria-label="Add to cart">Add</button>
        </article>
      `;
      const card = document.querySelector('[data-testid="item-card"]');
      const button = SallyStores.findAddButton(card, 'https://www.aldi.us/store/aldi/s?k=milk');

      expect(button).not.toBeNull();
      expect(button.getAttribute('aria-label')).toBe('Add to cart');
      expect(SallyStores.currencySymbol('US')).toBe('$');
    });

    test('uses the UK add button on an Aldi UK product card', () => {
      document.body.innerHTML = `
        <div class="product-tile">
          <span class="product-tile__name">Whole Milk 2L</span>
          <button class="product-tile__add-to-cart">Add</button>
        </div>
      `;
      const card = document.querySelector('.product-tile');
      const button = SallyStores.findAddButton(card, 'https://www.aldi.co.uk/search?q=milk');

      expect(button).not.toBeNull();
      expect(button.className).toBe('product-tile__add-to-cart');
      expect(SallyStores.cartUrl('aldi', 'GB')).toBe('https://www.aldi.co.uk/checkout/cart');
      expect(SallyStores.currencySymbol('GB')).toBe('£');
    });
  });

  describe('persistence', () => {
    test('saves a new country and store and reads it back', async () => {
      const mem = memoryStorage();

      const first = await SallyStores.writePreference({ country: 'us', store: 'ALDI' });
      expect(first).toMatchObject({ country: 'US', store: 'aldi' });
      expect(await SallyStores.readPreference()).toMatchObject({ country: 'US', store: 'aldi' });

      const second = await SallyStores.writePreference({ country: 'GB', store: 'ocado' });
      expect(second).toMatchObject({ country: 'GB', store: 'ocado' });
      expect(await SallyStores.readPreference()).toMatchObject({ country: 'GB', store: 'ocado' });
      expect(mem[SallyStores.PREFERENCE_KEY].country).toBe('GB');
    });

    test('rejects a store that does not exist in the chosen country', async () => {
      const mem = memoryStorage();
      mem[SallyStores.PREFERENCE_KEY] = { country: 'US', store: 'aldi', updatedAt: '2026-12-08T00:00:00.000Z' };

      const result = await SallyStores.writePreference({ country: 'US', store: 'ocado' });

      expect(result).toBeNull();
      expect(mem[SallyStores.PREFERENCE_KEY]).toMatchObject({ country: 'US', store: 'aldi' });
      expect(SallyStores.normalizePreference({ country: 'US', store: 'ocado' })).toBeNull();
      expect(SallyStores.defaultStoreForCountry('US')).toBe('aldi');
      expect(SallyStores.deliveryField('US').placeholder).toBe('60601');
      expect(SallyStores.deliveryField('GB').placeholder).toBe('SW1A 1AA');
    });
  });

  describe('sign-in does not lock the market', () => {
    test('auth callback does not write a store preference or a country', () => {
      const source = fs.readFileSync(path.join(root, 'background/service-worker.js'), 'utf8');
      const authStart = source.indexOf('async function handleAuthCallback');
      const authEnd = source.indexOf('async function handleLogout');
      const authCallback = source.slice(authStart, authEnd);

      expect(authCallback).not.toContain('sallyStorePreference');
      expect(authCallback).not.toContain('country');
      expect(source).toContain('planShopping');
      expect(source).not.toMatch(/store \|\| detectedStore \|\| 'ocado'/);
      expect(source).toContain("importScripts('websocket-client.js', '../shared/store-catalog.js')");
    });

    test('the side panel and popup expose country and store controls', () => {
      const popup = fs.readFileSync(path.join(root, 'popup/popup.html'), 'utf8');
      const sidepanel = fs.readFileSync(path.join(root, 'sidepanel/sidepanel.html'), 'utf8');

      [popup, sidepanel].forEach((html) => {
        expect(html).toContain('id="country-select"');
        expect(html).toContain('id="default-store-select"');
        expect(html).toContain('id="switch-site-btn"');
        expect(html).toContain('id="open-target-store-btn"');
        expect(html).toContain('../shared/store-catalog.js');
      });
    });

    test('the extension can run on US Aldi as well as UK Aldi', () => {
      const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
      const contentScript = manifest.content_scripts[0];

      expect(contentScript.js[0]).toBe('shared/store-catalog.js');
      ['https://www.aldi.us/*', 'https://aldi.us/*', 'https://shop.aldi.us/*', 'https://www.aldi.co.uk/*'].forEach((pattern) => {
        expect(manifest.host_permissions).toContain(pattern);
        expect(contentScript.matches).toContain(pattern);
      });
    });
  });
});
