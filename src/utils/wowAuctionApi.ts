import { SupportedLang } from '../types';

const RULESET = 2;
const TOKEN_REFRESH_MARGIN_MS = 60_000;

const ITEM_LOCALES: Record<SupportedLang, string> = { es: 'es_MX', en: 'en_US' };

interface ApiAuction {
  item: { id: number };
  buyout?: number;
  quantity: number;
}

interface ApiCommodity {
  item: { id: number };
  unit_price: number;
}

interface AuctionsResponse<T> {
  auctions?: T[];
}

export interface HouseSnapshot {
  lastModified: string;
  lowestPrices: Map<number, number>;
}

let cachedToken: { value: string; expiresAt: number } | null = null;

function region(): string {
  return (process.env.BLIZZARD_REGION ?? 'us').toLowerCase();
}

export function isAuctionApiConfigured(): boolean {
  return Boolean(process.env.BLIZZARD_CLIENT_ID && process.env.BLIZZARD_CLIENT_SECRET);
}

async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) return cachedToken.value;

  const credentials = Buffer.from(
    `${process.env.BLIZZARD_CLIENT_ID}:${process.env.BLIZZARD_CLIENT_SECRET}`,
  ).toString('base64');

  const res = await fetch('https://oauth.battle.net/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  if (!res.ok) throw new Error(`Blizzard OAuth failed with status ${res.status}`);

  const body = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = {
    value: body.access_token,
    expiresAt: Date.now() + body.expires_in * 1000 - TOKEN_REFRESH_MARGIN_MS,
  };
  return cachedToken.value;
}

async function apiGet(
  path: string,
  namespace: 'dynamic' | 'static',
  options: { locale?: string; ifModifiedSince?: string } = {},
): Promise<Response> {
  const query = new URLSearchParams({
    namespace: `${namespace}-forever-${region()}`,
    locale: options.locale ?? 'en_US',
  });
  const headers: Record<string, string> = { Authorization: `Bearer ${await getAccessToken()}` };
  if (options.ifModifiedSince) headers['If-Modified-Since'] = options.ifModifiedSince;

  const res = await fetch(`https://${region()}.api.blizzard.com${path}?${query}`, { headers });
  if (res.status === 401) cachedToken = null;
  return res;
}

type JsonResult<T> = { notModified: true } | { notModified: false; lastModified: string; data: T };

async function getJson<T>(path: string, ifModifiedSince?: string): Promise<JsonResult<T>> {
  const res = await apiGet(path, 'dynamic', { ifModifiedSince });
  if (res.status === 304) return { notModified: true };
  if (!res.ok) throw new Error(`Blizzard API ${res.status} for ${path}`);
  return {
    notModified: false,
    lastModified: res.headers.get('last-modified') ?? '',
    data: (await res.json()) as T,
  };
}

function keepLowest(prices: Map<number, number>, itemId: number, price: number): void {
  const current = prices.get(itemId);
  if (current === undefined || price < current) prices.set(itemId, price);
}

/**
 * Lowest buyout per unit for every item listed in a house, merging regular auctions and
 * commodities. Returns null when the house has not changed since `ifModifiedSince`.
 */
export async function fetchLowestPrices(
  houseId: number,
  ifModifiedSince?: string,
): Promise<HouseSnapshot | null> {
  const basePath = `/data/wow/ruleset/${RULESET}/auctions/${houseId}`;

  const items = await getJson<AuctionsResponse<ApiAuction>>(basePath, ifModifiedSince);
  if (items.notModified) return null;

  const lowestPrices = new Map<number, number>();
  for (const auction of items.data.auctions ?? []) {
    if (auction.buyout === undefined) continue;
    keepLowest(lowestPrices, auction.item.id, auction.buyout / auction.quantity);
  }

  const commodities = await getJson<AuctionsResponse<ApiCommodity>>(`${basePath}/commodities`);
  if (!commodities.notModified) {
    for (const commodity of commodities.data.auctions ?? []) {
      keepLowest(lowestPrices, commodity.item.id, commodity.unit_price);
    }
  }

  return { lastModified: items.lastModified, lowestPrices };
}

export async function fetchItemIcon(itemId: number): Promise<string | undefined> {
  const res = await apiGet(`/data/wow/media/item/${itemId}`, 'static');
  if (!res.ok) return undefined;
  const body = (await res.json()) as { assets?: { key: string; value: string }[] };
  return body.assets?.find((asset) => asset.key === 'icon')?.value;
}

export async function fetchItemName(itemId: number, lang: SupportedLang): Promise<string | undefined> {
  const res = await apiGet(`/data/wow/item/${itemId}`, 'static', { locale: ITEM_LOCALES[lang] });
  if (!res.ok) return undefined;
  const body = (await res.json()) as { name?: string };
  return body.name;
}
