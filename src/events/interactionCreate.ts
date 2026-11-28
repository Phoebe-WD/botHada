import {
  ButtonInteraction,
  Interaction,
  MessageFlags,
  StringSelectMenuInteraction,
} from 'discord.js';
import { findGvgEvent, getGvgSchedule, removeGvgSignup, setGvgSignup } from '../utils/config';
import { buildGvgComponents, buildGvgEmbed } from '../utils/gvgEmbed';
import { isJobKey } from '../utils/gvgJobs';
import { t } from '../utils/i18n';
import { BotEvent, GvgEventData, GvgStatus } from '../types';

type GvgInteraction = ButtonInteraction | StringSelectMenuInteraction;

const STATUS_ACTIONS: Record<string, GvgStatus> = {
  yes: 'attending',
  maybe: 'tentative',
  no: 'declined',
};

async function handleGvgComponent(interaction: GvgInteraction, guildId: string) {
  const [, eventId, action] = interaction.customId.split(':');
  const chose = interaction.isStringSelectMenu() ? interaction.values[0] : action;
  console.log(`GvG: ${interaction.user.tag} -> ${chose} on event ${eventId}`);

  const event = await findGvgEvent(eventId);
  if (!event) {
    return interaction.reply({
      content: await t(guildId, 'gvg.button.not_found'),
      flags: MessageFlags.Ephemeral,
    });
  }
  if (event.closed) {
    return interaction.reply({
      content: await t(guildId, 'gvg.button.closed'),
      flags: MessageFlags.Ephemeral,
    });
  }

  const userId = interaction.user.id;
  const current = event.signups.find((s) => s.userId === userId);
  const currentJob = current?.job && isJobKey(current.job) ? current.job : undefined;

  let updated: GvgEventData | null;
  if (interaction.isStringSelectMenu()) {
    const job = interaction.values[0];
    if (!isJobKey(job)) return;
    updated = await setGvgSignup(eventId, { userId, status: 'attending', job });
  } else if (action === 'leave') {
    updated = await removeGvgSignup(eventId, userId);
  } else {
    const status = STATUS_ACTIONS[action];
    if (!status) return;
    updated = await setGvgSignup(eventId, { userId, status, job: currentJob });
  }

  if (!updated) return;

  const schedule = await getGvgSchedule(guildId);
  const jobEmojis = schedule?.jobEmojis ?? {};

  await interaction.update({
    embeds: [await buildGvgEmbed(updated, jobEmojis)],
    components: await buildGvgComponents(updated, jobEmojis),
  });
}

const event: BotEvent = {
  name: 'interactionCreate',
  async execute(...args: unknown[]) {
    const interaction = args[0] as Interaction;

    if (!interaction.isButton() && !interaction.isStringSelectMenu()) return;
    if (!interaction.customId.startsWith('gvg:')) return;
    if (!interaction.guildId) return;

    await handleGvgComponent(interaction, interaction.guildId);
  },
};

export default event;
