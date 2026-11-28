import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageActionRowComponentBuilder,
  StringSelectMenuBuilder,
} from 'discord.js';
import { GvgEventData, GvgJobGroup, GvgJobKey, GvgSignup } from '../types';
import { GROUP_EMOJIS, GVG_JOBS, GVG_JOB_GROUPS, findJob, jobEmoji } from './gvgJobs';
import { t } from './i18n';

const EMBED_COLOR = 0x9b59b6;
const FIELD_LIMIT = 1024;

function unixSeconds(date: Date): number {
  return Math.floor(date.getTime() / 1000);
}

/**
 * The @everyone role shares its id with the guild and is not mentionable through the
 * `<@&id>` syntax — Discord only notifies on the literal `@everyone` text.
 */
export function formatMention(guildId: string, roleId: string): string {
  return roleId === guildId ? '@everyone' : `<@&${roleId}>`;
}

function hasKnownJob(signup: GvgSignup): boolean {
  return Boolean(signup.job && findJob(signup.job));
}

function attendingWithJob(signups: GvgSignup[], job: GvgJobKey): GvgSignup[] {
  return signups.filter((s) => s.status === 'attending' && s.job === job);
}

function renderMembers(signups: GvgSignup[], startIndex: number, empty: string): string {
  if (signups.length === 0) return empty;

  let text = '';
  for (let i = 0; i < signups.length; i++) {
    const line = `\`${startIndex + i}\` <@${signups[i].userId}>\n`;
    if (text.length + line.length > FIELD_LIMIT - 16) {
      return `${text}*+${signups.length - i}*`;
    }
    text += line;
  }
  return text;
}

function countGroup(signups: GvgSignup[], group: GvgJobGroup): number {
  return signups.filter(
    (s) => s.status === 'attending' && s.job && findJob(s.job)?.group === group,
  ).length;
}

export async function buildGvgEmbed(
  event: GvgEventData,
  jobEmojis: Record<string, string>,
): Promise<EmbedBuilder> {
  const gid = event.guildId;
  const { signups } = event;

  const attending = signups.filter((s) => s.status === 'attending');
  const tentative = signups.filter((s) => s.status === 'tentative');
  const declined = signups.filter((s) => s.status === 'declined');
  const noJob = attending.filter((s) => !hasKnownJob(s));

  const empty = await t(gid, 'gvg.embed.empty');

  const embed = new EmbedBuilder()
    .setColor(EMBED_COLOR)
    .setTitle(event.title)
    .addFields(
      {
        name: await t(gid, 'gvg.embed.date'),
        value: `<t:${unixSeconds(event.startsAt)}:F>`,
        inline: true,
      },
      {
        name: await t(gid, 'gvg.embed.countdown'),
        value: `<t:${unixSeconds(event.startsAt)}:R>`,
        inline: true,
      },
      {
        name: await t(gid, 'gvg.embed.attending'),
        value: `**${attending.length}**`,
        inline: true,
      },
    );

  if (event.description) embed.setDescription(event.description);

  for (const group of GVG_JOB_GROUPS) {
    embed.addFields({
      name: `${GROUP_EMOJIS[group]} ${await t(gid, `gvg.groups.${group}`)}`,
      value: `**${countGroup(signups, group)}**`,
      inline: true,
    });
  }

  let counter = 1;
  for (const job of GVG_JOBS) {
    const members = attendingWithJob(signups, job.key);
    if (members.length === 0) continue;

    embed.addFields({
      name: `${jobEmoji(job, jobEmojis)} ${await t(gid, `gvg.jobs.${job.key}`)} (${members.length})`,
      value: renderMembers(members, counter, empty),
      inline: true,
    });
    counter += members.length;
  }

  if (noJob.length > 0) {
    embed.addFields({
      name: `👍 ${await t(gid, 'gvg.embed.nojob')} (${noJob.length})`,
      value: renderMembers(noJob, counter, empty),
      inline: false,
    });
  }

  if (tentative.length > 0) {
    embed.addFields({
      name: `❓ ${await t(gid, 'gvg.embed.tentative')} (${tentative.length})`,
      value: renderMembers(tentative, 1, empty),
      inline: false,
    });
  }

  if (declined.length > 0) {
    embed.addFields({
      name: `👎 ${await t(gid, 'gvg.embed.declined')} (${declined.length})`,
      value: renderMembers(declined, 1, empty),
      inline: false,
    });
  }

  if (signups.length === 0) {
    embed.addFields({ name: '​', value: await t(gid, 'gvg.embed.nobody') });
  }

  embed.setFooter({
    text: event.closed
      ? await t(gid, 'gvg.embed.closed')
      : await t(gid, 'gvg.embed.footer', { id: event.id }),
  });

  return embed;
}

async function buildJobSelect(
  event: GvgEventData,
  jobEmojis: Record<string, string>,
  disabled: boolean,
): Promise<StringSelectMenuBuilder> {
  const gid = event.guildId;
  const select = new StringSelectMenuBuilder()
    .setCustomId(`gvg:${event.id}:job`)
    .setPlaceholder(await t(gid, 'gvg.select.placeholder'))
    .setDisabled(disabled);

  for (const job of GVG_JOBS) {
    select.addOptions({
      label: await t(gid, `gvg.jobs.${job.key}`),
      value: job.key,
      description: `${await t(gid, `gvg.bases.${job.base}`)} · ${await t(gid, `gvg.groups.${job.group}`)}`,
      emoji: jobEmoji(job, jobEmojis),
    });
  }

  return select;
}

export async function buildGvgComponents(
  event: GvgEventData,
  jobEmojis: Record<string, string>,
  disabled = false,
): Promise<ActionRowBuilder<MessageActionRowComponentBuilder>[]> {
  const gid = event.guildId;

  const selectRow = new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
    await buildJobSelect(event, jobEmojis, disabled),
  );

  // No "I'm in" button: picking a class from the select already means attending, and a
  // class-less yes defeats the purpose of tracking the GvG composition.
  const statusRow = new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`gvg:${event.id}:maybe`)
      .setLabel(await t(gid, 'gvg.buttons.maybe'))
      .setEmoji('❓')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`gvg:${event.id}:no`)
      .setLabel(await t(gid, 'gvg.buttons.no'))
      .setEmoji('👎')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled),
  );

  return [selectRow, statusRow];
}
