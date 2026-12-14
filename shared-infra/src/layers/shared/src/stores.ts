// The storefronts that share this backend. Both are OarsLand LLC brands, marketed separately:
//   farms       GreenLove Farms (greenlove-farms.com)
//   sustaindiy  Sustain DIY (sustaindiy.com)
// A record or request without a store belongs to `farms`, so everything written before stores existed keeps working.

export const STORES = ['farms', 'sustaindiy'] as const;
export type Store = (typeof STORES)[number];
export const DEFAULT_STORE: Store = 'farms';

export const isStore = (v: unknown): v is Store => typeof v === 'string' && (STORES as readonly string[]).includes(v);

/** The store a value names, or `farms` when it is missing or not a store. */
export const storeOf = (v: unknown): Store => (isStore(v) ? v : DEFAULT_STORE);

export interface StoreBrand {
  name: string;
  /** Small line under every email. */
  footer: string;
  /** Email colours and fonts (inline styles only). */
  email: {
    background: string;
    text: string;
    bodyText: string;
    secondary: string;   // addresses, labels
    muted: string;       // fine print
    rule: string;
    accent: string;       // wordmark, links and buttons
    buttonText: string;
    headingFont: string;
    bodyFont: string;
  };
}

const SANS = 'Helvetica,Arial,sans-serif';

export const BRANDS: Record<Store, StoreBrand> = {
  farms: {
    name: 'GreenLove Farms',
    footer: 'GreenLove Farms LLC · Houston & Conroe, Texas',
    email: {
      background: '#f4f1ea', text: '#2f3a2f', bodyText: '#3d463d', secondary: '#5b6358', muted: '#7a7f75', rule: '#e6e1d6',
      accent: '#4a7c3f', buttonText: '#ffffff', headingFont: "Georgia,'Times New Roman',serif", bodyFont: SANS,
    },
  },
  // No logo yet: emails show a text wordmark, the same as the site header.
  sustaindiy: {
    name: 'Sustain DIY',
    footer: 'Sustain DIY · a brand of OarsLand LLC',
    email: {
      background: '#f5f6f0', text: '#0b2415', bodyText: '#24382b', secondary: '#4a5a4f', muted: '#6b7a6f', rule: '#e4e8dc',
      accent: '#144b24', buttonText: '#ffffff', headingFont: SANS, bodyFont: SANS,
    },
  },
};

// Per-store settings that differ by environment come from each function's environment:
//   farms       WEB_URL, SES_FROM, SES_REPLY_TO
//   sustaindiy  WEB_URL_SUSTAINDIY, SES_FROM_SUSTAINDIY, SES_REPLY_TO_SUSTAINDIY
// Stacks fill them from SSM /greenlove/{env}/... (see shared-infra).
const envSuffix = (store: Store) => (store === 'farms' ? '' : `_${store.toUpperCase()}`);

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
}

/** The store's website, for links in emails. */
export const storeWebUrl = (store: Store) => required(`WEB_URL${envSuffix(store)}`);

/** The store's sender ("Name <address>") and reply-to address for transactional email. */
export const storeSender = (store: Store) => ({
  from: required(`SES_FROM${envSuffix(store)}`),
  replyTo: process.env[`SES_REPLY_TO${envSuffix(store)}`] || process.env.SES_REPLY_TO || undefined,
});
