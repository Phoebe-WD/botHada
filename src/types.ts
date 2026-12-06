import { ChatInputCommandInteraction, Client, Message, SlashCommandBuilder, SlashCommandSubcommandsOnlyBuilder, SlashCommandOptionsOnlyBuilder } from 'discord.js';

export type SlashCommandData = SlashCommandBuilder | SlashCommandSubcommandsOnlyBuilder | SlashCommandOptionsOnlyBuilder;

export interface BotCommand {
  name: string;
  aliases?: string[];
  data: SlashCommandData;
  execute(interaction: ChatInputCommandInteraction, client: Client): Promise<unknown>;
  executePrefix(message: Message, args: string[], client: Client): Promise<unknown>;
}

export interface BotEvent {
  name: string;
  execute(...args: unknown[]): Promise<void>;
}

export interface RolesData {
  [emoji: string]: string;
}

export interface WelcomeData {
  channel?: string;
  message?: string;
  image?: string;
  color?: string;
}

export interface GuildSettings {
  language?: string;
}

export interface GuildsData {
  [guildId: string]: GuildSettings;
}

export type SupportedLang = 'es' | 'en';

export type GvgJobKey =
  | 'knight'
  | 'crusader'
  | 'hunter'
  | 'bard'
  | 'wizard'
  | 'sage'
  | 'priest'
  | 'monk'
  | 'blacksmith'
  | 'alchemist'
  | 'assassin'
  | 'rogue'
  | 'summoner'
  | 'gunslinger';

export type GvgJobBase =
  | 'swordsman'
  | 'archer'
  | 'mage'
  | 'acolyte'
  | 'merchant'
  | 'thief'
  | 'apprentice'
  | 'gunslinger';

export type GvgJobGroup = 'tank' | 'dps' | 'support';

export type GvgStatus = 'attending' | 'tentative' | 'declined';

export interface GvgJob {
  key: GvgJobKey;
  base: GvgJobBase;
  group: GvgJobGroup;
  emoji: string;
}

export interface GvgSignup {
  userId: string;
  status: GvgStatus;
  job?: GvgJobKey;
}

export interface GvgEventData {
  id: string;
  guildId: string;
  channelId: string;
  messageId?: string;
  title: string;
  description?: string;
  startsAt: Date;
  mentionRoleId?: string;
  signups: GvgSignup[];
  remindersSent: number[];
  posted: boolean;
  closed: boolean;
}

export type AuctionFaction = 'alliance' | 'horde' | 'neutral';

export type AuctionMode = 'normal' | 'pvp' | 'rp' | 'rppvp';

export interface AuctionProfileData {
  faction: AuctionFaction;
  mode: AuctionMode;
}

export interface WishlistItemData {
  id: string;
  guildId: string;
  userId: string;
  itemId: number;
  itemName?: string;
  maxPrice: number;
  lastNotifiedPrice?: number;
}

export interface GvgScheduleData {
  channelId: string;
  title: string;
  description?: string;
  weekdays: number[];
  time: string;
  timezone: string;
  reminderOffsets: number[];
  postBeforeHours: number;
  mentionRoleId?: string;
  jobEmojis: Record<string, string>;
  enabled: boolean;
}
