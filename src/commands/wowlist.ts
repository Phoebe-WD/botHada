import {
  ChannelType,
  Client,
  MessageFlags,
  PermissionFlagsBits,
  PermissionsBitField,
  SlashCommandBuilder,
} from 'discord.js';
import {
  deleteAuctionData,
  getAuctionChannel,
  getAuctionProfile,
  getGuildLanguage,
  getUserWishlist,
  removeWishlistItem,
  saveWishlistItem,
  setAuctionChannel,
  setAuctionProfile,
} from '../utils/config';
import {
  AUCTION_FACTIONS,
  AUCTION_MODES,
  describeHouse,
  parseFaction,
  parseMode,
} from '../utils/auctionHouses';
import { deliverAlert } from '../utils/auctionWatcher';
import { formatPrice, parsePrice } from '../utils/goldFormat';
import { t } from '../utils/i18n';
import { fetchItemName, isAuctionApiConfigured } from '../utils/wowAuctionApi';
import {
  AuctionFaction,
  AuctionMode,
  AuctionProfileData,
  BotCommand,
  SupportedLang,
} from '../types';

const MAX_ITEMS_PER_USER = 25;
const ADMIN_SUBCOMMANDS = ['channel', 'test'];

const SAMPLE_ITEM_ID = 2589;
const SAMPLE_PRICE = 12_500;
const SAMPLE_MAX_PRICE = 20_000;
const SAMPLE_PROFILE: AuctionProfileData = { faction: 'horde', mode: 'normal' };

async function itemLanguage(gid: string): Promise<SupportedLang> {
  return (await getGuildLanguage(gid)) === 'en' ? 'en' : 'es';
}

function parseItemId(input: string): number | null {
  const match = input.trim().match(/item=(\d+)/) ?? input.trim().match(/^#?(\d+)$/);
  return match ? Number(match[1]) : null;
}

async function runConfig(
  gid: string,
  userId: string,
  faction: AuctionFaction,
  mode: AuctionMode,
): Promise<string> {
  await setAuctionProfile(gid, userId, { faction, mode });
  return t(gid, 'wishlist.config.success', { house: await describeHouse(gid, { faction, mode }) });
}

async function runAdd(gid: string, userId: string, itemInput: string, priceInput: string): Promise<string> {
  if (!isAuctionApiConfigured()) return t(gid, 'wishlist.not_configured');
  if (!(await getAuctionProfile(gid, userId))) return t(gid, 'wishlist.add.no_profile');

  const itemId = parseItemId(itemInput);
  if (itemId === null) return t(gid, 'wishlist.invalid_item');

  const maxPrice = parsePrice(priceInput);
  if (maxPrice === null) return t(gid, 'wishlist.add.invalid_price');

  const wishlist = await getUserWishlist(gid, userId);
  if (wishlist.length >= MAX_ITEMS_PER_USER && !wishlist.some((i) => i.itemId === itemId)) {
    return t(gid, 'wishlist.add.limit', { max: String(MAX_ITEMS_PER_USER) });
  }

  const itemName = await fetchItemName(itemId, await itemLanguage(gid)).catch(() => undefined);
  await saveWishlistItem({ guildId: gid, userId, itemId, itemName, maxPrice });

  const success = await t(gid, 'wishlist.add.success', {
    item: itemName ?? `#${itemId}`,
    price: await formatPrice(gid, maxPrice),
  });
  const channelHint = (await getAuctionChannel(gid)) ? '' : `\n${await t(gid, 'wishlist.add.no_channel')}`;
  return success + channelHint;
}

async function runRemove(gid: string, userId: string, itemInput: string): Promise<string> {
  const itemId = parseItemId(itemInput);
  if (itemId === null) return t(gid, 'wishlist.invalid_item');

  const removed = await removeWishlistItem(gid, userId, itemId);
  return t(gid, removed ? 'wishlist.remove.success' : 'wishlist.remove.not_found', { id: String(itemId) });
}

async function runList(gid: string, userId: string): Promise<string> {
  const profile = await getAuctionProfile(gid, userId);
  const house = profile ? await describeHouse(gid, profile) : await t(gid, 'wishlist.list.no_profile');
  const header = await t(gid, 'wishlist.list.header', { house });

  const wishlist = await getUserWishlist(gid, userId);
  if (wishlist.length === 0) return `${header}\n${await t(gid, 'wishlist.list.empty')}`;

  const lines = await Promise.all(
    wishlist.map(
      async (item) => `• **${item.itemName ?? `#${item.itemId}`}** (\`${item.itemId}\`) ≤ ${await formatPrice(gid, item.maxPrice)}`,
    ),
  );
  return `${header}\n${lines.join('\n')}`;
}

async function runChannel(gid: string, channelId: string): Promise<string> {
  await setAuctionChannel(gid, channelId);
  return t(gid, 'wishlist.channel.success', { channel: `<#${channelId}>` });
}

async function runTest(client: Client, gid: string, userId: string): Promise<string> {
  const profile = (await getAuctionProfile(gid, userId)) ?? SAMPLE_PROFILE;
  const itemName = isAuctionApiConfigured()
    ? await fetchItemName(SAMPLE_ITEM_ID, await itemLanguage(gid)).catch(() => undefined)
    : undefined;

  const delivery = await deliverAlert(
    client,
    {
      item: { id: 'test', guildId: gid, userId, itemId: SAMPLE_ITEM_ID, itemName, maxPrice: SAMPLE_MAX_PRICE },
      profile,
    },
    SAMPLE_PRICE,
    await t(gid, 'wishlist.test.preface'),
  );
  return t(gid, `wishlist.test.${delivery}`);
}

async function runReset(gid: string, userId: string): Promise<string> {
  const deleted = await deleteAuctionData(gid, userId);
  return t(gid, deleted ? 'wishlist.reset.success' : 'wishlist.reset.nothing');
}

const command: BotCommand = {
  name: 'wowlist',

  data: new SlashCommandBuilder()
    .setName('wowlist')
    .setDescription('WoW Forever auction house price alerts')
    .addSubcommand((sub) =>
      sub
        .setName('config')
        .setDescription('Set your faction and game mode')
        .addStringOption((option) =>
          option
            .setName('faction')
            .setDescription('Your faction')
            .setRequired(true)
            .addChoices(
              { name: 'Alliance', value: 'alliance' },
              { name: 'Horde', value: 'horde' },
              { name: 'Neutral (Blackwater)', value: 'neutral' },
            ),
        )
        .addStringOption((option) =>
          option
            .setName('mode')
            .setDescription('Your game mode')
            .setRequired(true)
            .addChoices(
              { name: 'Normal', value: 'normal' },
              { name: 'PvP', value: 'pvp' },
              { name: 'RP', value: 'rp' },
              { name: 'RP-PvP', value: 'rppvp' },
            ),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('add')
        .setDescription('Get alerted when an item drops to your price')
        .addStringOption((option) =>
          option.setName('item').setDescription('Item ID or Wowhead link').setRequired(true),
        )
        .addStringOption((option) =>
          option.setName('price').setDescription('Max price, e.g. 12g 50s 25c').setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('remove')
        .setDescription('Remove an item from your wishlist')
        .addStringOption((option) =>
          option.setName('item').setDescription('Item ID').setRequired(true),
        ),
    )
    .addSubcommand((sub) => sub.setName('list').setDescription('Show your wishlist'))
    .addSubcommand((sub) =>
      sub.setName('reset').setDescription('Delete your auction profile and your whole wishlist'),
    )
    .addSubcommand((sub) =>
      sub.setName('test').setDescription('Admin: post a sample alert in the alerts channel'),
    )
    .addSubcommand((sub) =>
      sub
        .setName('channel')
        .setDescription('Admin: set the channel where alerts are posted')
        .addChannelOption((option) =>
          option
            .setName('channel')
            .setDescription('Alerts channel')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true),
        ),
    ),

  async execute(interaction, client) {
    const gid = interaction.guildId!;
    const userId = interaction.user.id;
    const sub = interaction.options.getSubcommand();
    const isAdmin = interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) ?? false;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    if (ADMIN_SUBCOMMANDS.includes(sub) && !isAdmin) {
      return interaction.editReply({ content: await t(gid, 'common.no_permissions') });
    }

    let content: string;
    switch (sub) {
      case 'config':
        content = await runConfig(
          gid,
          userId,
          interaction.options.getString('faction', true) as AuctionFaction,
          interaction.options.getString('mode', true) as AuctionMode,
        );
        break;
      case 'add':
        content = await runAdd(
          gid,
          userId,
          interaction.options.getString('item', true),
          interaction.options.getString('price', true),
        );
        break;
      case 'remove':
        content = await runRemove(gid, userId, interaction.options.getString('item', true));
        break;
      case 'list':
        content = await runList(gid, userId);
        break;
      case 'reset':
        content = await runReset(gid, userId);
        break;
      case 'test':
        content = await runTest(client, gid, userId);
        break;
      case 'channel':
        content = await runChannel(gid, interaction.options.getChannel('channel', true).id);
        break;
      default:
        content = await t(gid, 'wishlist.usage');
    }

    return interaction.editReply({ content });
  },

  async executePrefix(message, args, client) {
    const gid = message.guild!.id;
    const userId = message.author.id;
    const sub = args.shift()?.toLowerCase() ?? '';
    const isAdmin =
      (message.member?.permissions as PermissionsBitField | undefined)?.has(
        PermissionsBitField.Flags.Administrator,
      ) ?? false;

    if (ADMIN_SUBCOMMANDS.includes(sub) && !isAdmin) {
      return message.reply(await t(gid, 'common.no_permissions'));
    }

    switch (sub) {
      case 'config': {
        const faction = parseFaction(args[0] ?? '');
        const mode = parseMode(args[1] ?? '');
        if (!faction || !mode) {
          return message.reply(
            await t(gid, 'wishlist.config.usage', {
              factions: AUCTION_FACTIONS.join(', '),
              modes: AUCTION_MODES.join(', '),
            }),
          );
        }
        return message.reply(await runConfig(gid, userId, faction, mode));
      }
      case 'add': {
        const [item, ...price] = args;
        if (!item || price.length === 0) return message.reply(await t(gid, 'wishlist.add.usage'));
        return message.reply(await runAdd(gid, userId, item, price.join(' ')));
      }
      case 'remove': {
        const [item] = args;
        if (!item) return message.reply(await t(gid, 'wishlist.remove.usage'));
        return message.reply(await runRemove(gid, userId, item));
      }
      case 'list':
        return message.reply(await runList(gid, userId));
      case 'reset':
        return message.reply(await runReset(gid, userId));
      case 'test':
        return message.reply(await runTest(client, gid, userId));
      case 'channel': {
        const channelId = args[0]?.match(/^<#(\d+)>$/)?.[1];
        if (!channelId) return message.reply(await t(gid, 'wishlist.channel.usage'));
        return message.reply(await runChannel(gid, channelId));
      }
      default:
        return message.reply(await t(gid, 'wishlist.usage'));
    }
  },
};

export default command;
