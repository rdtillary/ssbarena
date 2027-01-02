// Single place to change the Pro subscription price.
export const PRO_PRICE_INR = 99;
export const PRO_PERIOD_DAYS = 30;
// The 3-month pass: Pro paid once, no autopay. Offered everywhere next to the monthly plan.
export const PASS_MONTHS = 3;
export const PASS_PRICE_INR = 249;

// Every pay-once duration (months). The full list shows only when autopay fails and the user uses FamPay.
export const ONE_TIME_MONTHS = [1, 2, 3, 6, 12];

/** Price of a pay-once duration: every 3 months at the pass price, the rest at the monthly price. */
export const oneTimePrice = (months: number) =>
  Math.floor(months / PASS_MONTHS) * PASS_PRICE_INR + (months % PASS_MONTHS) * PRO_PRICE_INR;

/** The plans a checkout can open with. */
export type ProPlan = 'monthly' | 'pass' | 'lifetime';

// One-time Lifetime Pass: no expiry, includes a personal mentor.
export const LIFETIME_PRICE_INR = 999;

// Only set this if Pro was genuinely sold at this price before.
// When set, it is shown struck through next to the current price.
export const ORIGINAL_PRICE_INR: number | null = null;

// Lowest price of an exam capsule (written-exam mocks + SSB Pack till the exam).
// Used on the home page plans section; each capsule's own price lives with the capsule.
export const CAPSULE_FROM_PRICE_INR = 199;
