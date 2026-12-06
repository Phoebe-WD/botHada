import { t } from './i18n';
import { AuctionFaction, AuctionMode, AuctionProfileData } from '../types';

export const AUCTION_FACTIONS: AuctionFaction[] = ['alliance', 'horde', 'neutral'];

export const AUCTION_MODES: AuctionMode[] = ['normal', 'pvp', 'rp', 'rppvp'];

const HOUSE_IDS: Record<AuctionMode, Record<AuctionFaction, number>> = {
  pvp: { alliance: 110, horde: 113, neutral: 116 },
  normal: { alliance: 111, horde: 114, neutral: 117 },
  rp: { alliance: 119, horde: 120, neutral: 121 },
  rppvp: { alliance: 123, horde: 124, neutral: 125 },
};

const FACTION_ALIASES: Record<string, AuctionFaction> = {
  alliance: 'alliance',
  alianza: 'alliance',
  horde: 'horde',
  horda: 'horde',
  neutral: 'neutral',
  blackwater: 'neutral',
};

export function getHouseId(profile: AuctionProfileData): number {
  return HOUSE_IDS[profile.mode][profile.faction];
}

export async function describeHouse(guildId: string, profile: AuctionProfileData): Promise<string> {
  const faction = await t(guildId, `wishlist.factions.${profile.faction}`);
  const mode = await t(guildId, `wishlist.modes.${profile.mode}`);
  return `${faction} · ${mode}`;
}

export function parseFaction(input: string): AuctionFaction | null {
  return FACTION_ALIASES[input.toLowerCase()] ?? null;
}

export function parseMode(input: string): AuctionMode | null {
  const mode = input.toLowerCase().replace(/[^a-z]/g, '');
  return (AUCTION_MODES as string[]).includes(mode) ? (mode as AuctionMode) : null;
}
