/** The longest data URL the account can store: about 300 KB of image bytes. */
export const MAX_CARD_BACK_LENGTH = 400000;

/**
 * Accepts an empty value, or a base64 data URL for a PNG, JPEG or WebP image
 * under MAX_CARD_BACK_LENGTH characters. Nothing else is stored.
 */
export function isCardBackImage(value: string): boolean {
  if (!value) return true;
  if (value.length > MAX_CARD_BACK_LENGTH) return false;
  return /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
}
