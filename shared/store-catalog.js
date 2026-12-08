/**
 * Sally store and country catalog.
 *
 * Sign-in does not store a market. Store URLs used to be a single UK map
 * (`aldi` always meant aldi.co.uk, and an unrecognized tab fell through to
 * Ocado). A US Aldi tab was therefore treated as the wrong site. Preferences
 * live in chrome.storage.local under PREFERENCE_KEY and can be changed any
 * time after sign-in.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.SallyStores = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const PREFERENCE_KEY = 'sallyStorePreference';

  const COUNTRIES = [
    { id: 'GB', name: 'United Kingdom', defaultStore: 'ocado' },
    { id: 'US', name: 'United States', defaultStore: 'aldi' },
  ];

  const STORES = [
    {
      id: 'tesco',
      name: 'Tesco',
      regions: {
        GB: region({
          hosts: ['tesco.com'],
          homeUrl: 'https://www.tesco.com/groceries/',
          cartUrl: 'https://www.tesco.com/groceries/en-GB/trolley',
          currency: 'GBP',
          searchUrl: (query) => `https://www.tesco.com/groceries/en-GB/search?query=${encodeURIComponent(query)}`,
          matchPatterns: ['https://www.tesco.com/*', 'https://secure.tesco.com/*'],
        }),
      },
    },
    {
      id: 'sainsburys',
      name: "Sainsbury's",
      regions: {
        GB: region({
          hosts: ['sainsburys.co.uk'],
          homeUrl: 'https://www.sainsburys.co.uk/gol-ui/',
          cartUrl: 'https://www.sainsburys.co.uk/gol-ui/trolley',
          currency: 'GBP',
          searchUrl: (query) => `https://www.sainsburys.co.uk/gol-ui/SearchResults/${encodeURIComponent(query)}`,
          matchPatterns: ['https://www.sainsburys.co.uk/*'],
        }),
      },
    },
    {
      id: 'asda',
      name: 'ASDA',
      regions: {
        GB: region({
          hosts: ['asda.com'],
          homeUrl: 'https://groceries.asda.com/',
          cartUrl: 'https://groceries.asda.com/trolley',
          currency: 'GBP',
          searchUrl: (query) => `https://groceries.asda.com/search/${encodeURIComponent(query)}`,
          matchPatterns: ['https://groceries.asda.com/*'],
        }),
      },
    },
    {
      id: 'ocado',
      name: 'Ocado',
      regions: {
        GB: region({
          hosts: ['ocado.com'],
          homeUrl: 'https://www.ocado.com/',
          cartUrl: 'https://www.ocado.com/webshop/getBasket.do',
          currency: 'GBP',
          searchUrl: (query) => `https://www.ocado.com/search?q=${encodeURIComponent(query)}`,
          matchPatterns: ['https://www.ocado.com/*'],
          productSelectors: ['[data-sku]', '.fop-item', '[class*="product-pod"]'],
          addButtonSelectors: ['.fop-add-to-basket', 'button[aria-label*="Add"]', 'button[aria-label*="basket"]'],
        }),
      },
    },
    {
      id: 'waitrose',
      name: 'Waitrose',
      regions: {
        GB: region({
          hosts: ['waitrose.com'],
          homeUrl: 'https://www.waitrose.com/ecom/shop/',
          cartUrl: 'https://www.waitrose.com/ecom/shop/trolley',
          currency: 'GBP',
          searchUrl: (query) => `https://www.waitrose.com/ecom/shop/search?searchTerm=${encodeURIComponent(query)}`,
          matchPatterns: ['https://www.waitrose.com/*'],
        }),
      },
    },
    {
      id: 'morrisons',
      name: 'Morrisons',
      regions: {
        GB: region({
          hosts: ['morrisons.com'],
          homeUrl: 'https://groceries.morrisons.com/',
          cartUrl: 'https://groceries.morrisons.com/trolley',
          currency: 'GBP',
          searchUrl: (query) => `https://groceries.morrisons.com/search?q=${encodeURIComponent(query)}`,
          matchPatterns: ['https://groceries.morrisons.com/*', 'https://www.morrisons.com/*'],
        }),
      },
    },
    {
      id: 'aldi',
      name: 'Aldi',
      regions: {
        GB: region({
          hosts: ['aldi.co.uk'],
          homeUrl: 'https://www.aldi.co.uk/',
          cartUrl: 'https://www.aldi.co.uk/checkout/cart',
          currency: 'GBP',
          searchUrl: (query) => `https://www.aldi.co.uk/search?q=${encodeURIComponent(query)}`,
          matchPatterns: ['https://www.aldi.co.uk/*'],
          productSelectors: ['.product-tile', '.product-card', '.search-results__item'],
          addButtonSelectors: [
            '.product-tile__add-to-cart',
            '[data-testid="add-to-cart"]',
            'button[aria-label*="Add"]',
            'button[aria-label*="basket"]',
          ],
        }),
        US: region({
          hosts: ['aldi.us'],
          homeUrl: 'https://www.aldi.us/store/aldi/storefront',
          cartUrl: 'https://www.aldi.us/store/aldi/cart',
          currency: 'USD',
          searchUrl: (query) => `https://www.aldi.us/store/aldi/s?k=${encodeURIComponent(query)}`,
          matchPatterns: ['https://www.aldi.us/*', 'https://aldi.us/*', 'https://shop.aldi.us/*'],
          productSelectors: [
            '[data-testid="item-card"]',
            '[data-testid*="item_card"]',
            '[data-testid*="ItemCard"]',
            'a[href*="/products/"]',
          ],
          addButtonSelectors: [
            'button[aria-label*="Add to cart"]',
            'button[aria-label*="Add to Cart"]',
            'button[data-testid*="add-to-cart"]',
            'button[data-testid*="addItem"]',
            'button[aria-label^="Add "]',
          ],
        }),
      },
    },
  ];

  function region(config) {
    return {
      hosts: config.hosts,
      homeUrl: config.homeUrl,
      cartUrl: config.cartUrl,
      currency: config.currency,
      buildSearchUrl: config.searchUrl,
      matchPatterns: config.matchPatterns || [],
      productSelectors: config.productSelectors || [],
      addButtonSelectors: config.addButtonSelectors || [],
    };
  }

  function countryById(countryId) {
    return COUNTRIES.find((country) => country.id === countryId) || null;
  }

  function storeById(storeId) {
    return STORES.find((store) => store.id === storeId) || null;
  }

  function countryName(countryId) {
    return countryById(countryId)?.name || countryId || '';
  }

  function storeName(storeId) {
    return storeById(storeId)?.name || storeId || '';
  }

  function formatLabel(storeId, countryId) {
    const name = storeName(storeId);
    const country = countryName(countryId);
    return country ? `${name} (${country})` : name;
  }

  function countriesForStore(storeId) {
    const store = storeById(storeId);
    if (!store) return [];
    return Object.keys(store.regions);
  }

  function getVariant(storeId, countryId) {
    const store = storeById(String(storeId || '').toLowerCase());
    const country = String(countryId || '').toUpperCase();
    const variant = store?.regions[country];
    if (!variant) return null;
    return {
      storeId: store.id,
      storeName: store.name,
      country,
      countryName: countryName(country),
      label: formatLabel(store.id, country),
      ...variant,
    };
  }

  function hostnameMatches(hostname, domain) {
    const host = String(hostname || '').toLowerCase();
    const expected = String(domain || '').toLowerCase();
    if (!host || !expected) return false;
    return host === expected || host.endsWith('.' + expected);
  }

  function hostMatches(hostname, host) {
    return hostnameMatches(hostname, host);
  }

  function detectSite(url) {
    if (!url) return null;
    let hostname = '';
    try {
      hostname = new URL(url).hostname.toLowerCase();
    } catch (error) {
      return null;
    }

    const matches = [];
    STORES.forEach((store) => {
      Object.keys(store.regions).forEach((country) => {
        const variant = store.regions[country];
        variant.hosts.forEach((host) => {
          if (hostMatches(hostname, host)) {
            matches.push({ host, storeId: store.id, country });
          }
        });
      });
    });

    matches.sort((a, b) => b.host.length - a.host.length);
    const match = matches[0];
    if (!match) return null;

    const variant = getVariant(match.storeId, match.country);
    return {
      storeId: match.storeId,
      country: match.country,
      hostname,
      host: hostname.replace(/^www\./, ''),
      label: variant.label,
      homeUrl: variant.homeUrl,
      cartUrl: variant.cartUrl,
      currency: variant.currency,
    };
  }

  function variantForUrl(url) {
    const detected = detectSite(url);
    if (!detected) return null;
    return getVariant(detected.storeId, detected.country);
  }

  function isSupportedUrl(url) {
    return detectSite(url) !== null;
  }

  function isSearchUrl(url) {
    const detected = detectSite(url);
    if (!detected || !url) return false;
    if (detected.storeId === 'aldi' && detected.country === 'US') {
      try {
        const parsed = new URL(url);
        const path = parsed.pathname.replace(/\/$/, '');
        return path.endsWith('/store/aldi/s') || parsed.searchParams.has('k');
      } catch (error) {
        return false;
      }
    }
    return url.includes('/search')
      || url.includes('query=')
      || url.includes('searchTerm=')
      || url.includes('/SearchResults/')
      || url.includes('?q=')
      || url.includes('&q=');
  }

  function searchUrl(storeId, countryId, query) {
    const variant = getVariant(storeId, countryId);
    if (!variant) return null;
    return variant.buildSearchUrl(query);
  }

  function cartUrl(storeId, countryId) {
    return getVariant(storeId, countryId)?.cartUrl || null;
  }

  function homeUrl(storeId, countryId) {
    return getVariant(storeId, countryId)?.homeUrl || null;
  }

  function listCountries() {
    return COUNTRIES.map((country) => ({ id: country.id, name: country.name }));
  }

  function storesForCountry(countryId) {
    const country = String(countryId || '').toUpperCase();
    return STORES.filter((store) => store.regions[country]).map((store) => ({
      id: store.id,
      name: store.name,
    }));
  }

  function defaultStoreForCountry(countryId) {
    const country = countryById(String(countryId || '').toUpperCase());
    if (!country) return null;
    if (getVariant(country.defaultStore, country.id)) return country.defaultStore;
    return storesForCountry(country.id)[0]?.id || null;
  }

  function deliveryField(countryId) {
    if (String(countryId || '').toUpperCase() === 'US') {
      return { label: 'Delivery ZIP code (optional)', placeholder: '60601' };
    }
    return { label: 'Delivery postcode (optional)', placeholder: 'SW1A 1AA' };
  }

  function currencySymbol(countryId) {
    return String(countryId || '').toUpperCase() === 'US' ? '$' : '£';
  }

  function normalizePreference(value) {
    if (!value || typeof value !== 'object') return null;
    const country = String(value.country || '').toUpperCase();
    const store = String(value.store || '').toLowerCase();
    if (!getVariant(store, country)) return null;
    return { country, store };
  }

  function describeTarget(storeId, countryId) {
    const variant = getVariant(storeId, countryId);
    if (!variant) return null;
    return {
      store: variant.storeId,
      country: variant.country,
      label: variant.label,
      homeUrl: variant.homeUrl,
      cartUrl: variant.cartUrl,
      host: variant.hosts[0],
    };
  }

  function mismatchMessage(detected, target, preference) {
    const openLabel = formatLabel(detected.storeId, detected.country);
    const targetLabel = formatLabel(target.store, target.country);
    const usingSaved = preference
      && preference.store === target.store
      && preference.country === target.country;
    const targetClause = usingSaved
      ? `Your saved store is ${targetLabel}.`
      : `This shop is set to ${targetLabel}.`;
    const sameChain = detected.storeId === target.store && detected.country !== target.country;
    const savedHost = getVariant(target.store, target.country)?.hosts[0];
    const guard = sameChain && savedHost
      ? ` Sally will stay on ${detected.host} instead of opening ${savedHost}.`
      : '';
    return `This page is ${openLabel} (${detected.host}). ${targetClause} Switch to ${openLabel}?${guard}`;
  }

  function readyDecision(storeId, countryId, navigate, savePreference) {
    const described = describeTarget(storeId, countryId);
    return {
      status: 'ready',
      store: described.store,
      country: described.country,
      label: described.label,
      navigate,
      homeUrl: described.homeUrl,
      cartUrl: described.cartUrl,
      savePreference: savePreference ? { country: described.country, store: described.store } : null,
    };
  }

  function planShopping({ tabUrl, requestedStore, preference, acceptOpenSite } = {}) {
    const detected = detectSite(tabUrl);
    const saved = normalizePreference(preference);
    const requested = typeof requestedStore === 'string' && requestedStore.trim()
      ? requestedStore.trim().toLowerCase()
      : null;

    if (acceptOpenSite) {
      if (!detected) {
        return {
          status: 'needs-preference',
          message: 'Open a supermarket page to switch Sally to that site.',
        };
      }
      return readyDecision(detected.storeId, detected.country, false, true);
    }

    if (requested && countriesForStore(requested).length === 0) {
      return {
        status: 'unsupported',
        message: `${storeName(requested)} is not a store Sally can shop.`,
      };
    }

    if (!requested && !saved) {
      if (detected) return readyDecision(detected.storeId, detected.country, false, true);
      return {
        status: 'needs-preference',
        message: 'Choose a country and default store in Sally. Nothing is saved until you do.',
      };
    }

    let target = null;
    if (requested) {
      const countries = countriesForStore(requested);
      if (saved && countries.includes(saved.country)) {
        target = { store: requested, country: saved.country };
      } else if (detected && detected.storeId === requested && countries.includes(detected.country)) {
        target = { store: requested, country: detected.country };
      } else if (countries.length === 1) {
        target = { store: requested, country: countries[0] };
      } else {
        return {
          status: 'needs-preference',
          message: `${storeName(requested)} is in more than one country. Choose the country in Sally settings.`,
        };
      }
    } else {
      target = { store: saved.store, country: saved.country };
    }

    if (!getVariant(target.store, target.country)) {
      return {
        status: 'unsupported',
        message: `${storeName(target.store)} is not available in ${countryName(target.country)}.`,
      };
    }

    if (!detected) {
      return readyDecision(target.store, target.country, true, !saved);
    }

    if (detected.storeId === target.store && detected.country === target.country) {
      return readyDecision(target.store, target.country, false, !saved);
    }

    const offer = {
      detected: {
        store: detected.storeId,
        country: detected.country,
        label: detected.label,
        host: detected.host,
        homeUrl: detected.homeUrl,
        cartUrl: detected.cartUrl,
      },
      target: describeTarget(target.store, target.country),
      message: mismatchMessage(detected, target, saved),
    };

    return {
      status: 'switch-required',
      message: offer.message,
      offer,
    };
  }

  function shouldNavigateAway({ currentUrl, store, country, navigateToStore }) {
    const detected = detectSite(currentUrl);
    const target = getVariant(store, country);
    if (!target) return { navigate: false, reason: 'unknown-store' };
    if (detected && detected.storeId === target.storeId && detected.country === target.country) {
      return { navigate: false, reason: 'already-there' };
    }
    if (detected && detected.storeId === target.storeId && detected.country !== target.country) {
      return { navigate: false, reason: 'country-mismatch' };
    }
    if (navigateToStore) {
      return { navigate: true, url: target.homeUrl, reason: 'open-chosen-store' };
    }
    return { navigate: false, reason: 'stay' };
  }

  function findAddButton(product, url) {
    if (!product || typeof product.querySelector !== 'function') return null;
    const variant = variantForUrl(url);
    if (!variant) return null;

    for (const selector of variant.addButtonSelectors) {
      try {
        const button = product.querySelector(selector);
        if (button && !button.disabled) return button;
      } catch (error) {
        // Ignore selectors the page's DOM implementation rejects.
      }
    }

    const buttons = product.querySelectorAll('button');
    for (const button of buttons) {
      if (button.disabled) continue;
      const label = `${button.getAttribute('aria-label') || ''} ${button.textContent || ''}`.toLowerCase();
      if (label.includes('add note') || label.includes('add to list')) continue;
      if (label.includes('add to cart') || label.includes('add to basket') || label.trim() === 'add') {
        return button;
      }
    }

    return null;
  }

  function matchPatterns() {
    const patterns = [];
    STORES.forEach((store) => {
      Object.keys(store.regions).forEach((country) => {
        store.regions[country].matchPatterns.forEach((pattern) => {
          if (!patterns.includes(pattern)) patterns.push(pattern);
        });
      });
    });
    return patterns;
  }

  async function readPreference() {
    const storage = globalThis.chrome?.storage?.local;
    if (!storage?.get) return null;
    const data = await storage.get([PREFERENCE_KEY]);
    return normalizePreference(data?.[PREFERENCE_KEY]);
  }

  async function writePreference(preference) {
    const normalized = normalizePreference(preference);
    const storage = globalThis.chrome?.storage?.local;
    if (!normalized || !storage?.set) return null;
    const record = {
      country: normalized.country,
      store: normalized.store,
      updatedAt: new Date().toISOString(),
    };
    await storage.set({ [PREFERENCE_KEY]: record });
    return record;
  }

  return {
    PREFERENCE_KEY,
    listCountries,
    storesForCountry,
    defaultStoreForCountry,
    countriesForStore,
    getVariant,
    detectSite,
    hostnameMatches,
    variantForUrl,
    isSupportedUrl,
    isSearchUrl,
    searchUrl,
    cartUrl,
    homeUrl,
    formatLabel,
    storeName,
    countryName,
    deliveryField,
    currencySymbol,
    normalizePreference,
    planShopping,
    shouldNavigateAway,
    findAddButton,
    matchPatterns,
    readPreference,
    writePreference,
  };
});
