// Single place to change the Pro subscription price.
export const PRO_PRICE_INR = 99;
export const PRO_PERIOD_DAYS = 30;
// Pay-once durations (months), offered only when autopay fails and the user uses FamPay.
export const ONE_TIME_MONTHS = [1, 2, 3, 6, 12];

// One-time Lifetime Pass: no expiry, includes a personal mentor.
export const LIFETIME_PRICE_INR = 999;

// Only set this if Pro was genuinely sold at this price before.
// When set, it is shown struck through next to the current price.
export const ORIGINAL_PRICE_INR: number | null = null;

// Lowest price of an exam capsule (written-exam mocks + SSB Pack till the exam).
// Used on the home page plans section; each capsule's own price lives with the capsule.
export const CAPSULE_FROM_PRICE_INR = 199;
