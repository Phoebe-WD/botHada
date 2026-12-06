import { t } from './i18n';

const COPPER_PER_SILVER = 100;
const COPPER_PER_GOLD = 10_000;

const PLAIN_GOLD = /^(\d+)(?:[.,](\d{1,4}))?$/;
const DENOMINATIONS = /^(?:(\d+)\s*[go])?\s*(?:(\d+)\s*[sp])?\s*(?:(\d+)\s*c)?$/;

/**
 * Parses "12g 50s 25c", "12o 50p 25c", "50s" or a plain gold amount ("12", "12.5") into copper.
 * Returns null when the input is malformed, silver/copper exceed 99, or the total is zero.
 */
export function parsePrice(input: string): number | null {
  const text = input.trim().toLowerCase();

  const plain = text.match(PLAIN_GOLD);
  if (plain) {
    const fraction = (plain[2] ?? '').padEnd(4, '0');
    const copper = Number(plain[1]) * COPPER_PER_GOLD + Number(fraction);
    return copper > 0 ? copper : null;
  }

  const parts = text.match(DENOMINATIONS);
  if (!parts || (!parts[1] && !parts[2] && !parts[3])) return null;

  const [gold, silver, copper] = [parts[1], parts[2], parts[3]].map((v) => Number(v ?? 0));
  if (silver > 99 || copper > 99) return null;

  const total = gold * COPPER_PER_GOLD + silver * COPPER_PER_SILVER + copper;
  return total > 0 ? total : null;
}

export async function formatPrice(guildId: string, totalCopper: number): Promise<string> {
  const amounts = [
    Math.floor(totalCopper / COPPER_PER_GOLD),
    Math.floor((totalCopper % COPPER_PER_GOLD) / COPPER_PER_SILVER),
    Math.round(totalCopper % COPPER_PER_SILVER),
  ];
  const letters = await Promise.all(
    ['gold', 'silver', 'copper'].map((unit) => t(guildId, `wishlist.units.${unit}`)),
  );

  const parts = amounts.flatMap((amount, i) => (amount > 0 ? [`${amount}${letters[i]}`] : []));
  return parts.length > 0 ? parts.join(' ') : `0${letters[2]}`;
}
