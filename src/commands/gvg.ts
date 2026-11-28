import {
  ChannelType,
  Client,
  MessageFlags,
  PermissionFlagsBits,
  PermissionsBitField,
  SlashCommandBuilder,
} from 'discord.js';
import {
  createGvgEvent,
  deleteGvgEvent,
  deleteGvgSchedule,
  findGvgEvent,
  getGvgSchedule,
  getUpcomingGvgEvents,
  saveGvgSchedule,
  setGvgJobEmoji,
} from '../utils/config';
import { formatMention } from '../utils/gvgEmbed';
import { GVG_JOBS, isJobKey } from '../utils/gvgJobs';
import {
  isValidTimezone,
  normalizeTime,
  parseDateTime,
  parseOffsets,
  parseWeekdays,
  postGvgEvent,
} from '../utils/gvgScheduler';
import { t } from '../utils/i18n';
import { BotCommand } from '../types';

const DEFAULT_TIMEZONE = 'America/Santiago';
const DEFAULT_REMINDERS = [180, 60];
const DEFAULT_POST_BEFORE_HOURS = 72;

const REQUIRED_PERMISSIONS = [
  { key: 'view', flag: PermissionFlagsBits.ViewChannel },
  { key: 'send', flag: PermissionFlagsBits.SendMessages },
  { key: 'embed', flag: PermissionFlagsBits.EmbedLinks },
  { key: 'history', flag: PermissionFlagsBits.ReadMessageHistory },
];

type ChannelCheck =
  | { ok: true }
  | { ok: false; reason: 'no_access' }
  | { ok: false; reason: 'missing'; missing: string[] };

interface SetupOptions {
  channelId: string;
  days: string;
  time: string;
  timezone: string;
  title?: string;
  description?: string;
  reminders?: string;
  mentionRoleId?: string;
  postBeforeHours?: number;
}

async function checkChannelAccess(client: Client, channelId: string): Promise<ChannelCheck> {
  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel?.isSendable() || channel.isDMBased()) return { ok: false, reason: 'no_access' };

  const me = channel.guild.members.me;
  const permissions = me && channel.permissionsFor(me);
  if (!permissions) return { ok: false, reason: 'no_access' };

  const missing = REQUIRED_PERMISSIONS.filter((p) => !permissions.has(p.flag)).map((p) => p.key);
  return missing.length > 0 ? { ok: false, reason: 'missing', missing } : { ok: true };
}

async function describeChannelProblem(
  gid: string,
  channelId: string,
  check: Exclude<ChannelCheck, { ok: true }>,
): Promise<string> {
  const channel = `<#${channelId}>`;
  if (check.reason === 'no_access') return t(gid, 'gvg.setup.no_access', { channel });

  const names = await Promise.all(check.missing.map((key) => t(gid, `gvg.permissions.${key}`)));
  return t(gid, 'gvg.setup.missing_permissions', { channel, permissions: names.join(', ') });
}

async function formatWeekdays(gid: string, weekdays: number[]): Promise<string> {
  const names = await Promise.all(weekdays.map((day) => t(gid, `gvg.weekdays.${day}`)));
  return names.join(', ');
}

async function runSetup(client: Client, gid: string, options: SetupOptions): Promise<string> {
  const weekdays = parseWeekdays(options.days);
  if (weekdays.length === 0) return t(gid, 'gvg.setup.invalid_days');

  const time = normalizeTime(options.time);
  if (!time) return t(gid, 'gvg.setup.invalid_time');
  if (!isValidTimezone(options.timezone)) return t(gid, 'gvg.setup.invalid_timezone');

  const reminderOffsets = options.reminders ? parseOffsets(options.reminders) : DEFAULT_REMINDERS;
  if (reminderOffsets.length === 0) return t(gid, 'gvg.setup.invalid_reminders');

  const access = await checkChannelAccess(client, options.channelId);
  if (!access.ok) return describeChannelProblem(gid, options.channelId, access);

  // setup replaces the whole schedule, so options left out are cleared rather than kept.
  const unset: string[] = [];
  if (!options.mentionRoleId) unset.push('mentionRoleId');
  if (!options.description) unset.push('description');

  await saveGvgSchedule(
    gid,
    {
      channelId: options.channelId,
      title: options.title || (await t(gid, 'gvg.default_title')),
      ...(options.description ? { description: options.description } : {}),
      weekdays,
      time,
      timezone: options.timezone,
      reminderOffsets,
      postBeforeHours: options.postBeforeHours ?? DEFAULT_POST_BEFORE_HOURS,
      ...(options.mentionRoleId ? { mentionRoleId: options.mentionRoleId } : {}),
      enabled: true,
    },
    unset,
  );

  return t(gid, 'gvg.setup.success', {
    days: await formatWeekdays(gid, weekdays),
    time,
    timezone: options.timezone,
    channel: `<#${options.channelId}>`,
    reminders: reminderOffsets.join(', '),
  });
}

async function runConfig(gid: string): Promise<string> {
  const schedule = await getGvgSchedule(gid);
  if (!schedule) return t(gid, 'gvg.config.none');

  return t(gid, 'gvg.config.current', {
    title: schedule.title,
    days: await formatWeekdays(gid, schedule.weekdays),
    time: schedule.time,
    timezone: schedule.timezone,
    channel: `<#${schedule.channelId}>`,
    reminders: schedule.reminderOffsets.join(', '),
    post: String(schedule.postBeforeHours),
    mention: schedule.mentionRoleId ? formatMention(gid, schedule.mentionRoleId) : '—',
  });
}

async function runReset(gid: string): Promise<string> {
  const deleted = await deleteGvgSchedule(gid);
  return t(gid, deleted ? 'gvg.reset.success' : 'gvg.config.none');
}

async function runCreate(
  client: Client,
  gid: string,
  date: string,
  timeInput: string,
  title?: string,
  channelId?: string,
): Promise<string> {
  const schedule = await getGvgSchedule(gid);
  const timezone = schedule?.timezone ?? DEFAULT_TIMEZONE;
  const targetChannel = channelId ?? schedule?.channelId;

  if (!targetChannel) return t(gid, 'gvg.create.no_channel');

  const access = await checkChannelAccess(client, targetChannel);
  if (!access.ok) return describeChannelProblem(gid, targetChannel, access);

  const time = normalizeTime(timeInput);
  if (!time) return t(gid, 'gvg.setup.invalid_time');

  const startsAt = parseDateTime(date, time, timezone);
  if (!startsAt) return t(gid, 'gvg.create.invalid_date');
  if (startsAt.toMillis() <= Date.now()) return t(gid, 'gvg.create.past_date');

  const event = await createGvgEvent({
    guildId: gid,
    channelId: targetChannel,
    title: title || schedule?.title || (await t(gid, 'gvg.default_title')),
    description: schedule?.description,
    startsAt: startsAt.toJSDate(),
    mentionRoleId: schedule?.mentionRoleId,
  });

  const posted = await postGvgEvent(client, event);
  if (!posted) {
    await deleteGvgEvent(event.id);
    return t(gid, 'gvg.create.post_failed');
  }

  return t(gid, 'gvg.create.success', {
    time: `<t:${Math.floor(startsAt.toMillis() / 1000)}:F>`,
    id: event.id,
  });
}

async function runList(gid: string): Promise<string> {
  const events = await getUpcomingGvgEvents(gid);
  if (events.length === 0) return t(gid, 'gvg.list.empty');

  const header = await t(gid, 'gvg.list.header');
  const lines = events.map(
    (event) =>
      `• <t:${Math.floor(event.startsAt.getTime() / 1000)}:F> — **${event.title}** · \`${event.id}\``,
  );
  return `${header}\n${lines.join('\n')}`;
}

async function runCancel(gid: string, eventId: string): Promise<string> {
  const event = await findGvgEvent(eventId);
  if (!event || event.guildId !== gid) return t(gid, 'gvg.cancel.not_found');

  await deleteGvgEvent(eventId);
  return t(gid, 'gvg.cancel.success', { title: event.title });
}

async function runEmoji(gid: string, job: string, emoji: string): Promise<string> {
  if (!isJobKey(job)) return t(gid, 'gvg.emoji.invalid_job');

  const saved = await setGvgJobEmoji(gid, job, emoji);
  if (!saved) return t(gid, 'gvg.config.none');

  return t(gid, 'gvg.emoji.success', { job: await t(gid, `gvg.jobs.${job}`), emoji });
}

const command: BotCommand = {
  name: 'gvg',

  data: new SlashCommandBuilder()
    .setName('gvg')
    .setDescription('Manage recurring GvG events with job sign-ups')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand((sub) =>
      sub
        .setName('setup')
        .setDescription('Configure the recurring GvG schedule')
        .addChannelOption((option) =>
          option
            .setName('channel')
            .setDescription('Channel where events are posted')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true),
        )
        .addStringOption((option) =>
          option
            .setName('days')
            .setDescription('Weekdays, e.g. mar,jue,dom')
            .setRequired(true),
        )
        .addStringOption((option) =>
          option.setName('time').setDescription('Start time HH:mm, e.g. 19:45').setRequired(true),
        )
        .addStringOption((option) =>
          option.setName('timezone').setDescription('IANA timezone, e.g. America/Santiago'),
        )
        .addStringOption((option) => option.setName('title').setDescription('Event title'))
        .addStringOption((option) =>
          option.setName('description').setDescription('Event description'),
        )
        .addStringOption((option) =>
          option.setName('reminders').setDescription('Minutes before start, e.g. 180,60'),
        )
        .addRoleOption((option) =>
          option.setName('mention').setDescription('Role to ping when the event is posted'),
        )
        .addIntegerOption((option) =>
          option
            .setName('post_before')
            .setDescription('Hours before start to publish the event')
            .setMinValue(1)
            .setMaxValue(336),
        ),
    )
    .addSubcommand((sub) =>
      sub.setName('config').setDescription('Show the current GvG schedule'),
    )
    .addSubcommand((sub) =>
      sub.setName('reset').setDescription('Delete the recurring GvG schedule'),
    )
    .addSubcommand((sub) =>
      sub
        .setName('create')
        .setDescription('Create a single GvG event now')
        .addStringOption((option) =>
          option.setName('date').setDescription('Date DD-MM-YYYY').setRequired(true),
        )
        .addStringOption((option) =>
          option.setName('time').setDescription('Time HH:mm').setRequired(true),
        )
        .addStringOption((option) => option.setName('title').setDescription('Event title'))
        .addChannelOption((option) =>
          option
            .setName('channel')
            .setDescription('Channel to post in')
            .addChannelTypes(ChannelType.GuildText),
        ),
    )
    .addSubcommand((sub) => sub.setName('list').setDescription('List upcoming GvG events'))
    .addSubcommand((sub) =>
      sub
        .setName('cancel')
        .setDescription('Cancel an upcoming GvG event')
        .addStringOption((option) =>
          option.setName('id').setDescription('Event ID').setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('emoji')
        .setDescription('Override the emoji shown for a job')
        .addStringOption((option) =>
          option
            .setName('job')
            .setDescription('Job to customize')
            .setRequired(true)
            .addChoices(...GVG_JOBS.map((job) => ({ name: job.key, value: job.key }))),
        )
        .addStringOption((option) =>
          option.setName('emoji').setDescription('Emoji to use').setRequired(true),
        ),
    ),

  async execute(interaction, client) {
    const gid = interaction.guildId!;
    const sub = interaction.options.getSubcommand();
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    let content: string;
    switch (sub) {
      case 'setup':
        content = await runSetup(client, gid, {
          channelId: interaction.options.getChannel('channel', true).id,
          days: interaction.options.getString('days', true),
          time: interaction.options.getString('time', true),
          timezone: interaction.options.getString('timezone') ?? DEFAULT_TIMEZONE,
          title: interaction.options.getString('title') ?? undefined,
          description: interaction.options.getString('description') ?? undefined,
          reminders: interaction.options.getString('reminders') ?? undefined,
          mentionRoleId: interaction.options.getRole('mention')?.id,
          postBeforeHours: interaction.options.getInteger('post_before') ?? undefined,
        });
        break;
      case 'config':
        content = await runConfig(gid);
        break;
      case 'reset':
        content = await runReset(gid);
        break;
      case 'create':
        content = await runCreate(
          client,
          gid,
          interaction.options.getString('date', true),
          interaction.options.getString('time', true),
          interaction.options.getString('title') ?? undefined,
          interaction.options.getChannel('channel')?.id,
        );
        break;
      case 'list':
        content = await runList(gid);
        break;
      case 'cancel':
        content = await runCancel(gid, interaction.options.getString('id', true));
        break;
      case 'emoji':
        content = await runEmoji(
          gid,
          interaction.options.getString('job', true),
          interaction.options.getString('emoji', true),
        );
        break;
      default:
        content = await t(gid, 'gvg.unknown_subcommand');
    }

    return interaction.editReply({ content });
  },

  async executePrefix(message, args, client) {
    if (!message.member || !('permissions' in message.member)) return;
    if (
      !(message.member.permissions as PermissionsBitField).has(
        PermissionsBitField.Flags.Administrator,
      )
    ) {
      return message.reply(await t(message.guild!.id, 'common.no_permissions'));
    }

    const gid = message.guild!.id;
    const sub = args.shift()?.toLowerCase();

    switch (sub) {
      case 'setup': {
        const [channel, days, time, timezone] = args;
        const channelId = channel?.match(/^<#(\d+)>$/)?.[1];
        if (!channelId || !days || !time) {
          return message.reply(await t(gid, 'gvg.setup.usage'));
        }
        return message.reply(
          await runSetup(client, gid, {
            channelId,
            days,
            time,
            timezone: timezone || DEFAULT_TIMEZONE,
          }),
        );
      }
      case 'config':
        return message.reply(await runConfig(gid));
      case 'reset':
        return message.reply(await runReset(gid));
      case 'create': {
        const [date, time, ...title] = args;
        if (!date || !time) return message.reply(await t(gid, 'gvg.create.usage'));
        return message.reply(await runCreate(client, gid, date, time, title.join(' ') || undefined));
      }
      case 'list':
        return message.reply(await runList(gid));
      case 'cancel': {
        const [id] = args;
        if (!id) return message.reply(await t(gid, 'gvg.cancel.usage'));
        return message.reply(await runCancel(gid, id));
      }
      case 'emoji': {
        const [job, emoji] = args;
        if (!job || !emoji) return message.reply(await t(gid, 'gvg.emoji.usage'));
        return message.reply(await runEmoji(gid, job.toLowerCase(), emoji));
      }
      default:
        return message.reply(await t(gid, 'gvg.unknown_subcommand'));
    }
  },
};

export default command;
