import { Client } from 'discord.js';
import { DateTime } from 'luxon';
import {
  claimGvgEventForPosting,
  closeGvgEvent,
  createGvgEvent,
  getEnabledGvgSchedules,
  getGvgEventsPending,
  getGvgEventsToPost,
  getGvgSchedule,
  gvgEventExists,
  markGvgReminderSent,
  setGvgEventMessage,
} from './config';
import { buildGvgComponents, buildGvgEmbed, formatMention } from './gvgEmbed';
import { t } from './i18n';
import { GvgEventData, GvgScheduleData } from '../types';

const TICK_MS = 60_000;

// luxon weekdays: 1 = Monday ... 7 = Sunday
const WEEKDAY_ALIASES: Record<string, number> = {
  lun: 1, mon: 1,
  mar: 2, tue: 2,
  mie: 3, 'mié': 3, wed: 3,
  jue: 4, thu: 4,
  vie: 5, fri: 5,
  sab: 6, 'sáb': 6, sat: 6,
  dom: 7, sun: 7,
};

export function parseWeekdays(input: string): number[] {
  const parts = input.split(/[,\s]+/).filter(Boolean);
  const days = new Set<number>();

  for (const part of parts) {
    const day = WEEKDAY_ALIASES[part.toLowerCase().slice(0, 3)];
    if (!day) return [];
    days.add(day);
  }
  return [...days].sort((a, b) => a - b);
}

export function parseOffsets(input: string): number[] {
  const parts = input.split(/[,\s]+/).filter(Boolean);
  const offsets: number[] = [];

  for (const part of parts) {
    const value = Number(part);
    if (!Number.isInteger(value) || value <= 0) return [];
    offsets.push(value);
  }
  return [...new Set(offsets)].sort((a, b) => b - a);
}

export function normalizeTime(input: string): string | null {
  const match = input.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;

  const hour = Number(match[1]);
  if (hour > 23 || Number(match[2]) > 59) return null;

  return `${String(hour).padStart(2, '0')}:${match[2]}`;
}

export function isValidTimezone(timezone: string): boolean {
  return DateTime.now().setZone(timezone).isValid;
}

export function parseDateTime(date: string, time: string, timezone: string): DateTime | null {
  for (const format of ['dd-MM-yyyy HH:mm', 'd-M-yyyy HH:mm', 'yyyy-MM-dd HH:mm']) {
    const parsed = DateTime.fromFormat(`${date.trim()} ${time}`, format, { zone: timezone });
    if (parsed.isValid) return parsed;
  }
  return null;
}

function upcomingOccurrences(schedule: GvgScheduleData, withinHours: number): DateTime[] {
  const now = DateTime.now().setZone(schedule.timezone);
  const [hour, minute] = schedule.time.split(':').map(Number);
  const limit = now.plus({ hours: withinHours });
  const occurrences: DateTime[] = [];

  for (let offset = 0; offset <= Math.ceil(withinHours / 24) + 1; offset++) {
    const candidate = now
      .plus({ days: offset })
      .set({ hour, minute, second: 0, millisecond: 0 });

    if (!schedule.weekdays.includes(candidate.weekday)) continue;
    if (candidate <= now || candidate > limit) continue;
    occurrences.push(candidate);
  }
  return occurrences;
}

export async function postGvgEvent(client: Client, event: GvgEventData): Promise<boolean> {
  const channel = await client.channels.fetch(event.channelId).catch((error: unknown) => {
    const inGuild = client.guilds.cache.has(event.guildId);
    console.error(
      `GvG: cannot access channel ${event.channelId} — event guild ${event.guildId}, bot is member: ${inGuild}`,
      inGuild ? '(channel permissions)' : '(bot is NOT in that server)',
      error,
    );
    return null;
  });
  if (!channel?.isSendable()) return false;

  if (!(await claimGvgEventForPosting(event.id))) return false;

  const schedule = await getGvgSchedule(event.guildId);
  const jobEmojis = schedule?.jobEmojis ?? {};

  try {
    const message = await channel.send({
      content: event.mentionRoleId
        ? formatMention(event.guildId, event.mentionRoleId)
        : undefined,
      embeds: [await buildGvgEmbed(event, jobEmojis)],
      components: await buildGvgComponents(event, jobEmojis),
    });
    await setGvgEventMessage(event.id, message.id);
    console.log(`GvG: posted event ${event.id} (${event.title}) in ${event.channelId}`);
    return true;
  } catch (error) {
    console.error(`GvG: cannot post in channel ${event.channelId}:`, error);
    return false;
  }
}

async function materializeEvents(): Promise<void> {
  for (const { guildId, schedule } of await getEnabledGvgSchedules()) {
    for (const occurrence of upcomingOccurrences(schedule, schedule.postBeforeHours)) {
      const scheduleKey = `${guildId}:${occurrence.toUTC().toISO()}`;
      if (await gvgEventExists(scheduleKey)) continue;

      await createGvgEvent({
        guildId,
        channelId: schedule.channelId,
        title: schedule.title,
        description: schedule.description,
        startsAt: occurrence.toJSDate(),
        mentionRoleId: schedule.mentionRoleId,
        scheduleKey,
      });
    }
  }
}

async function postDueEvents(client: Client): Promise<void> {
  for (const event of await getGvgEventsToPost()) {
    await postGvgEvent(client, event);
  }
}

async function sendDueReminders(client: Client): Promise<void> {
  const now = Date.now();

  for (const event of await getGvgEventsPending()) {
    const startsAt = event.startsAt.getTime();
    if (now >= startsAt) continue;

    const schedule = await getGvgSchedule(event.guildId);
    for (const offset of schedule?.reminderOffsets ?? []) {
      if (event.remindersSent.includes(offset)) continue;
      if (now < startsAt - offset * 60_000) continue;
      if (!(await markGvgReminderSent(event.id, offset))) continue;

      const channel = await client.channels.fetch(event.channelId).catch(() => null);
      if (!channel?.isSendable()) continue;

      const mentions = event.signups
        .filter((s) => s.status === 'attending' || s.status === 'tentative')
        .map((s) => `<@${s.userId}>`)
        .join(' ');

      const header = await t(event.guildId, 'gvg.reminder', {
        title: event.title,
        time: `<t:${Math.floor(startsAt / 1000)}:R>`,
      });

      await channel
        .send({ content: mentions ? `${header}\n${mentions}` : header })
        .catch((error: unknown) =>
          console.error(`GvG: reminder ${offset}min failed for event ${event.id}:`, error),
        );
    }
  }
}

async function closeStartedEvents(client: Client): Promise<void> {
  const now = Date.now();

  for (const event of await getGvgEventsPending()) {
    if (now < event.startsAt.getTime()) continue;
    await closeGvgEvent(event.id);
    if (!event.messageId) continue;

    const channel = await client.channels.fetch(event.channelId).catch(() => null);
    if (!channel?.isTextBased()) continue;

    const message = await channel.messages.fetch(event.messageId).catch(() => null);
    if (!message) continue;

    const schedule = await getGvgSchedule(event.guildId);
    const jobEmojis = schedule?.jobEmojis ?? {};
    const closed: GvgEventData = { ...event, closed: true };

    await message
      .edit({
        embeds: [await buildGvgEmbed(closed, jobEmojis)],
        components: await buildGvgComponents(closed, jobEmojis, true),
      })
      .catch((error: unknown) =>
        console.error(`GvG: cannot close event ${event.id}:`, error),
      );
  }
}

async function tick(client: Client): Promise<void> {
  await materializeEvents();
  await postDueEvents(client);
  await sendDueReminders(client);
  await closeStartedEvents(client);
}

export function startGvgScheduler(client: Client): void {
  // A slow tick must never overlap the next one, or the same event gets posted twice.
  let running = false;

  const run = async () => {
    if (running) return;
    running = true;
    try {
      await tick(client);
    } catch (error) {
      console.error('GvG scheduler tick failed:', error);
    } finally {
      running = false;
    }
  };

  void run();
  setInterval(() => void run(), TICK_MS);
}
