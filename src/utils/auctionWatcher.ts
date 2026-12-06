import { Client, EmbedBuilder } from 'discord.js';
import { getAuctionChannel, getWishlistWatches, setWishlistLastNotified } from './config';
import { describeHouse, getHouseId } from './auctionHouses';
import { formatPrice } from './goldFormat';
import { t } from './i18n';
import { fetchItemIcon, fetchLowestPrices, isAuctionApiConfigured } from './wowAuctionApi';
import { AuctionProfileData, WishlistItemData } from '../types';

const TICK_MS = 10 * 60_000;
const ALERT_COLOR = '#F2C14E';

export interface Watch {
  item: WishlistItemData;
  profile: AuctionProfileData;
}

export type AlertDelivery = 'sent' | 'no_channel' | 'no_access' | 'failed';

const lastModifiedByHouse = new Map<number, string>();

function groupByHouse(watches: Watch[]): Map<number, Watch[]> {
  const groups = new Map<number, Watch[]>();
  for (const watch of watches) {
    const houseId = getHouseId(watch.profile);
    groups.set(houseId, [...(groups.get(houseId) ?? []), watch]);
  }
  return groups;
}

async function buildAlertEmbed(watch: Watch, price: number): Promise<EmbedBuilder> {
  const { item, profile } = watch;
  const gid = item.guildId;

  const embed = new EmbedBuilder()
    .setColor(ALERT_COLOR)
    .setTitle(`🔔 ${item.itemName ?? `#${item.itemId}`}`)
    .addFields(
      { name: await t(gid, 'wishlist.alert.price'), value: await formatPrice(gid, price), inline: true },
      { name: await t(gid, 'wishlist.alert.max'), value: await formatPrice(gid, item.maxPrice), inline: true },
      { name: await t(gid, 'wishlist.alert.house'), value: await describeHouse(gid, profile) },
    )
    .setFooter({ text: await t(gid, 'wishlist.alert.footer', { id: String(item.itemId) }) });

  const icon = await fetchItemIcon(item.itemId).catch(() => undefined);
  if (icon) embed.setThumbnail(icon);
  return embed;
}

export async function deliverAlert(
  client: Client,
  watch: Watch,
  price: number,
  preface?: string,
): Promise<AlertDelivery> {
  const { item } = watch;
  const channelId = await getAuctionChannel(item.guildId);
  if (!channelId) return 'no_channel';

  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel?.isSendable()) {
    console.error(`Auction: cannot access alert channel ${channelId} in guild ${item.guildId}`);
    return 'no_access';
  }

  const mention = await t(item.guildId, 'wishlist.alert.mention', { user: `<@${item.userId}>` });
  const content = preface ? `${preface}\n${mention}` : mention;
  const embed = await buildAlertEmbed(watch, price);

  try {
    await channel.send({ content, embeds: [embed], allowedMentions: { users: [item.userId] } });
    return 'sent';
  } catch (error) {
    console.error(`Auction: alert failed in channel ${channelId}:`, error);
    return 'failed';
  }
}

async function evaluateWatch(client: Client, watch: Watch, lowest: number | undefined): Promise<void> {
  const { item } = watch;

  if (lowest === undefined || lowest > item.maxPrice) {
    if (item.lastNotifiedPrice !== undefined) await setWishlistLastNotified(item.id, null);
    return;
  }
  if (item.lastNotifiedPrice !== undefined && lowest >= item.lastNotifiedPrice) return;

  if ((await deliverAlert(client, watch, lowest)) === 'sent') {
    await setWishlistLastNotified(item.id, lowest);
  }
}

async function checkHouse(client: Client, houseId: number, watches: Watch[]): Promise<void> {
  const snapshot = await fetchLowestPrices(houseId, lastModifiedByHouse.get(houseId));
  if (!snapshot) return;

  for (const watch of watches) {
    await evaluateWatch(client, watch, snapshot.lowestPrices.get(watch.item.itemId));
  }
  lastModifiedByHouse.set(houseId, snapshot.lastModified);
  console.log(`Auction: house ${houseId} updated (${snapshot.lastModified}), ${watches.length} watches checked`);
}

async function tick(client: Client): Promise<void> {
  for (const [houseId, watches] of groupByHouse(await getWishlistWatches())) {
    await checkHouse(client, houseId, watches).catch((error: unknown) =>
      console.error(`Auction: house ${houseId} check failed:`, error),
    );
  }
}

export function startAuctionWatcher(client: Client): void {
  if (!isAuctionApiConfigured()) {
    console.log('Auction: BLIZZARD_CLIENT_ID/SECRET not set, wishlist alerts disabled.');
    return;
  }

  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await tick(client);
    } catch (error) {
      console.error('Auction watcher tick failed:', error);
    } finally {
      running = false;
    }
  };

  void run();
  setInterval(() => void run(), TICK_MS);
}
