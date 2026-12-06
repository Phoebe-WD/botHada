import { HydratedDocument } from 'mongoose';
import RoleBinding from '../models/RoleBinding';
import WelcomeConfig from '../models/WelcomeConfig';
import GuildConfig from '../models/GuildConfig';
import GvgSchedule, { IGvgSchedule } from '../models/GvgSchedule';
import GvgEvent, { IGvgEvent } from '../models/GvgEvent';
import AuctionProfile from '../models/AuctionProfile';
import WishlistItem, { IWishlistItem } from '../models/WishlistItem';
import {
  AuctionFaction,
  AuctionMode,
  AuctionProfileData,
  WishlistItemData,
  RolesData,
  WelcomeData,
  GvgEventData,
  GvgJobKey,
  GvgScheduleData,
  GvgSignup,
  GvgStatus,
} from '../types';

// ==========================================
// ROLES
// ==========================================

export async function loadRoles(guildId: string): Promise<RolesData> {
  const bindings = await RoleBinding.find({ guildId });
  const roles: RolesData = {};
  for (const b of bindings) {
    roles[b.emoji] = b.roleId;
  }
  return roles;
}

export async function findRoleByEmoji(guildId: string, emoji: string): Promise<string | null> {
  const binding = await RoleBinding.findOne({ guildId, emoji });
  return binding?.roleId || null;
}

export async function saveRole(guildId: string, emoji: string, roleId: string): Promise<void> {
  await RoleBinding.findOneAndUpdate(
    { guildId, emoji },
    { $set: { roleId }, $setOnInsert: { guildId, emoji } },
    { upsert: true },
  );
}

export async function deleteRole(guildId: string, emoji: string): Promise<boolean> {
  const result = await RoleBinding.deleteOne({ guildId, emoji });
  return result.deletedCount > 0;
}

// ==========================================
// WELCOME
// ==========================================

export async function loadWelcome(guildId: string): Promise<WelcomeData> {
  const config = await WelcomeConfig.findOne({ guildId });
  if (!config) return {};
  return {
    channel: config.channel,
    message: config.message,
    image: config.image,
    color: config.color,
  };
}

export async function saveWelcome(guildId: string, data: WelcomeData): Promise<void> {
  await WelcomeConfig.findOneAndUpdate(
    { guildId },
    { $set: data, $setOnInsert: { guildId } },
    { upsert: true },
  );
}

export async function resetWelcome(guildId: string): Promise<void> {
  await WelcomeConfig.deleteOne({ guildId });
}

// ==========================================
// GUILD CONFIG (language)
// ==========================================

const langCache = new Map<string, { value: string; expires: number }>();
const LANG_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export async function getGuildLanguage(guildId: string): Promise<string> {
  const cached = langCache.get(guildId);
  if (cached && cached.expires > Date.now()) return cached.value;

  const config = await GuildConfig.findOne({ guildId });
  const lang = config?.language || 'es';
  langCache.set(guildId, { value: lang, expires: Date.now() + LANG_CACHE_TTL });
  return lang;
}

export async function setGuildLanguage(guildId: string, language: string): Promise<void> {
  await GuildConfig.findOneAndUpdate(
    { guildId },
    { $set: { language }, $setOnInsert: { guildId } },
    { upsert: true },
  );
  langCache.set(guildId, { value: language, expires: Date.now() + LANG_CACHE_TTL });
}

export async function getAuctionChannel(guildId: string): Promise<string | undefined> {
  const config = await GuildConfig.findOne({ guildId });
  return config?.auctionChannelId;
}

export async function setAuctionChannel(guildId: string, channelId: string): Promise<void> {
  await GuildConfig.findOneAndUpdate(
    { guildId },
    { $set: { auctionChannelId: channelId }, $setOnInsert: { guildId } },
    { upsert: true },
  );
}

// ==========================================
// AUCTION WISHLIST
// ==========================================

function toWishlistItemData(doc: HydratedDocument<IWishlistItem>): WishlistItemData {
  return {
    id: doc._id.toString(),
    guildId: doc.guildId,
    userId: doc.userId,
    itemId: doc.itemId,
    itemName: doc.itemName,
    maxPrice: doc.maxPrice,
    lastNotifiedPrice: doc.lastNotifiedPrice,
  };
}

export async function getAuctionProfile(
  guildId: string,
  userId: string,
): Promise<AuctionProfileData | null> {
  const doc = await AuctionProfile.findOne({ guildId, userId });
  return doc ? { faction: doc.faction as AuctionFaction, mode: doc.mode as AuctionMode } : null;
}

/** Switching house makes previously notified prices meaningless, so they are cleared. */
export async function setAuctionProfile(
  guildId: string,
  userId: string,
  profile: AuctionProfileData,
): Promise<void> {
  await AuctionProfile.findOneAndUpdate(
    { guildId, userId },
    { $set: profile, $setOnInsert: { guildId, userId } },
    { upsert: true },
  );
  await WishlistItem.updateMany({ guildId, userId }, { $unset: { lastNotifiedPrice: '' } });
}

export async function getUserWishlist(guildId: string, userId: string): Promise<WishlistItemData[]> {
  const docs = await WishlistItem.find({ guildId, userId }).sort({ itemName: 1 });
  return docs.map(toWishlistItemData);
}

export async function saveWishlistItem(data: {
  guildId: string;
  userId: string;
  itemId: number;
  itemName?: string;
  maxPrice: number;
}): Promise<void> {
  const { guildId, userId, itemId, ...fields } = data;
  await WishlistItem.findOneAndUpdate(
    { guildId, userId, itemId },
    {
      $set: fields,
      $setOnInsert: { guildId, userId, itemId },
      $unset: { lastNotifiedPrice: '' },
    },
    { upsert: true },
  );
}

export async function removeWishlistItem(
  guildId: string,
  userId: string,
  itemId: number,
): Promise<boolean> {
  const result = await WishlistItem.deleteOne({ guildId, userId, itemId });
  return result.deletedCount > 0;
}

export async function deleteAuctionData(guildId: string, userId: string): Promise<boolean> {
  const [profile, items] = await Promise.all([
    AuctionProfile.deleteOne({ guildId, userId }),
    WishlistItem.deleteMany({ guildId, userId }),
  ]);
  return profile.deletedCount + items.deletedCount > 0;
}

export async function getWishlistWatches(): Promise<
  { item: WishlistItemData; profile: AuctionProfileData }[]
> {
  const [items, profiles] = await Promise.all([WishlistItem.find(), AuctionProfile.find()]);
  const profileByUser = new Map(
    profiles.map((p) => [
      `${p.guildId}:${p.userId}`,
      { faction: p.faction as AuctionFaction, mode: p.mode as AuctionMode },
    ]),
  );

  return items.flatMap((doc) => {
    const profile = profileByUser.get(`${doc.guildId}:${doc.userId}`);
    return profile ? [{ item: toWishlistItemData(doc), profile }] : [];
  });
}

export async function setWishlistLastNotified(id: string, price: number | null): Promise<void> {
  const update = price === null
    ? { $unset: { lastNotifiedPrice: '' } }
    : { $set: { lastNotifiedPrice: price } };
  await WishlistItem.updateOne({ _id: id }, update);
}

// ==========================================
// GVG SCHEDULE
// ==========================================

function toScheduleData(doc: HydratedDocument<IGvgSchedule>): GvgScheduleData {
  return {
    channelId: doc.channelId,
    title: doc.title,
    description: doc.description,
    weekdays: [...doc.weekdays],
    time: doc.time,
    timezone: doc.timezone,
    reminderOffsets: [...doc.reminderOffsets],
    postBeforeHours: doc.postBeforeHours,
    mentionRoleId: doc.mentionRoleId,
    jobEmojis: doc.jobEmojis ? Object.fromEntries(doc.jobEmojis) : {},
    enabled: doc.enabled,
  };
}

export async function getGvgSchedule(guildId: string): Promise<GvgScheduleData | null> {
  const doc = await GvgSchedule.findOne({ guildId });
  return doc ? toScheduleData(doc) : null;
}

export async function saveGvgSchedule(
  guildId: string,
  data: Partial<GvgScheduleData>,
  unset: string[] = [],
): Promise<void> {
  const update: Record<string, unknown> = { $set: data, $setOnInsert: { guildId } };
  if (unset.length > 0) {
    update.$unset = Object.fromEntries(unset.map((field) => [field, '']));
  }

  await GvgSchedule.findOneAndUpdate({ guildId }, update, { upsert: true });
}

export async function setGvgJobEmoji(
  guildId: string,
  jobKey: GvgJobKey,
  emoji: string,
): Promise<boolean> {
  const result = await GvgSchedule.updateOne(
    { guildId },
    { $set: { [`jobEmojis.${jobKey}`]: emoji } },
  );
  return result.matchedCount > 0;
}

export async function deleteGvgSchedule(guildId: string): Promise<boolean> {
  const result = await GvgSchedule.deleteOne({ guildId });
  return result.deletedCount > 0;
}

export async function getEnabledGvgSchedules(): Promise<
  { guildId: string; schedule: GvgScheduleData }[]
> {
  const docs = await GvgSchedule.find({ enabled: true });
  return docs.map((doc) => ({ guildId: doc.guildId, schedule: toScheduleData(doc) }));
}

// ==========================================
// GVG EVENTS
// ==========================================

function toEventData(doc: HydratedDocument<IGvgEvent>): GvgEventData {
  return {
    id: doc._id.toString(),
    guildId: doc.guildId,
    channelId: doc.channelId,
    messageId: doc.messageId,
    title: doc.title,
    description: doc.description,
    startsAt: doc.startsAt,
    mentionRoleId: doc.mentionRoleId,
    signups: doc.signups.map((s) => ({
      userId: s.userId,
      status: s.status as GvgStatus,
      job: s.job as GvgJobKey | undefined,
    })),
    remindersSent: [...doc.remindersSent],
    posted: doc.posted,
    closed: doc.closed,
  };
}

export async function createGvgEvent(data: {
  guildId: string;
  channelId: string;
  title: string;
  description?: string;
  startsAt: Date;
  mentionRoleId?: string;
  scheduleKey?: string;
}): Promise<GvgEventData> {
  const doc = await GvgEvent.create(data);
  return toEventData(doc);
}

export async function findGvgEvent(eventId: string): Promise<GvgEventData | null> {
  const doc = await GvgEvent.findById(eventId);
  return doc ? toEventData(doc) : null;
}

export async function gvgEventExists(scheduleKey: string): Promise<boolean> {
  return (await GvgEvent.countDocuments({ scheduleKey })) > 0;
}

export async function getUpcomingGvgEvents(guildId: string): Promise<GvgEventData[]> {
  const docs = await GvgEvent.find({ guildId, closed: false }).sort({ startsAt: 1 });
  return docs.map(toEventData);
}

export async function getGvgEventsToPost(): Promise<GvgEventData[]> {
  const docs = await GvgEvent.find({ posted: false, closed: false }).sort({ startsAt: 1 });
  return docs.map(toEventData);
}

export async function getGvgEventsPending(): Promise<GvgEventData[]> {
  const docs = await GvgEvent.find({ posted: true, closed: false }).sort({ startsAt: 1 });
  return docs.map(toEventData);
}

/**
 * Atomically flips `posted` so overlapping scheduler ticks cannot publish the same event twice.
 * Returns false when another tick already claimed it.
 */
export async function claimGvgEventForPosting(eventId: string): Promise<boolean> {
  const result = await GvgEvent.updateOne({ _id: eventId, posted: false }, { $set: { posted: true } });
  return result.modifiedCount > 0;
}

export async function setGvgEventMessage(eventId: string, messageId: string): Promise<void> {
  await GvgEvent.updateOne({ _id: eventId }, { $set: { messageId } });
}

export async function markGvgReminderSent(eventId: string, offset: number): Promise<boolean> {
  const result = await GvgEvent.updateOne(
    { _id: eventId, remindersSent: { $ne: offset } },
    { $push: { remindersSent: offset } },
  );
  return result.modifiedCount > 0;
}

export async function closeGvgEvent(eventId: string): Promise<void> {
  await GvgEvent.updateOne({ _id: eventId }, { $set: { closed: true } });
}

export async function deleteGvgEvent(eventId: string): Promise<boolean> {
  const result = await GvgEvent.deleteOne({ _id: eventId });
  return result.deletedCount > 0;
}

export async function setGvgSignup(
  eventId: string,
  signup: GvgSignup,
): Promise<GvgEventData | null> {
  await GvgEvent.updateOne({ _id: eventId }, { $pull: { signups: { userId: signup.userId } } });
  const doc = await GvgEvent.findByIdAndUpdate(
    eventId,
    { $push: { signups: signup } },
    { returnDocument: 'after' },
  );
  return doc ? toEventData(doc) : null;
}

export async function removeGvgSignup(
  eventId: string,
  userId: string,
): Promise<GvgEventData | null> {
  const doc = await GvgEvent.findByIdAndUpdate(
    eventId,
    { $pull: { signups: { userId } } },
    { returnDocument: 'after' },
  );
  return doc ? toEventData(doc) : null;
}
