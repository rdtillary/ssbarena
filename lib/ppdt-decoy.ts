// Blurred stand-in pictures for PPDT cards. They are made-up scenes (see
// scripts/make-ppdt-decoys.py), never a real PPDT picture, so a card looks like
// it has a photo without giving away the scene that will come up in the test.
const DECOYS = 12;

/** A stand-in for this test: mixed up across tests, but the same on every visit. */
export function ppdtDecoy(id: number): string {
  // 7 shares no factor with 12, so any 12 tests in a row all look different.
  return `/media/ppdt-decoys/${((id * 7 + 3) % DECOYS) + 1}.webp`;
}
