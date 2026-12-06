import dotenv from 'dotenv';
import path from 'path';
dotenv.config({
  path: [
    path.resolve(__dirname, '..', '.env.production'),
    path.resolve(__dirname, '..', '.env'),
  ],
  quiet: true,
});

import { Client, GatewayIntentBits, Partials, Collection } from 'discord.js';
import fs from 'fs';
import { connectDB } from './utils/database';
import { t } from './utils/i18n';
import { startGvgScheduler } from './utils/gvgScheduler';
import { startAuctionWatcher } from './utils/auctionWatcher';
import { BotCommand, BotEvent } from './types';

// ==========================================
// CLIENT INITIALIZATION
// ==========================================
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessageReactions,
  ],
  partials: [Partials.Message, Partials.Channel, Partials.Reaction],
});

// ==========================================
// LOAD COMMANDS
// ==========================================
const commands = new Collection<string, BotCommand>();

const commandFiles = fs.readdirSync(path.join(__dirname, 'commands')).filter((f) => (f.endsWith('.js') || f.endsWith('.ts')) && !f.endsWith('.d.ts'));
for (const file of commandFiles) {
  const mod = require(path.join(__dirname, 'commands', file));
  const command: BotCommand = mod.default || mod;
  commands.set(command.name, command);
  if (command.aliases) {
    for (const alias of command.aliases) {
      commands.set(alias, command);
    }
  }
}

// ==========================================
// LOAD EVENTS
// ==========================================
const eventFiles = fs.readdirSync(path.join(__dirname, 'events')).filter((f) => (f.endsWith('.js') || f.endsWith('.ts')) && !f.endsWith('.d.ts'));
for (const file of eventFiles) {
  const mod = require(path.join(__dirname, 'events', file));
  const event: BotEvent = mod.default || mod;
  client.on(event.name, (...args: unknown[]) => event.execute(...args).catch(console.error));
}

// ==========================================
// SLASH COMMAND HANDLER
// ==========================================
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const command = commands.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction, client);
  } catch (error) {
    console.error(`Error executing /${interaction.commandName}:`, error);
    const errorMsg = interaction.guild
      ? await t(interaction.guild.id, 'common.error')
      : 'An error occurred.';
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ content: errorMsg, ephemeral: true }).catch(console.error);
    } else {
      await interaction.reply({ content: errorMsg, ephemeral: true }).catch(console.error);
    }
  }
});

// ==========================================
// PREFIX COMMAND HANDLER
// ==========================================
client.on('messageCreate', async (message) => {
  if (message.author.bot) return;
  if (!message.guild) return;
  if (!message.content.startsWith('!')) return;

  const args = message.content.slice(1).trim().split(/ +/);
  const commandName = args.shift()?.toLowerCase();
  if (!commandName) return;

  const command = commands.get(commandName);
  if (!command) return;

  try {
    await command.executePrefix(message, args, client);
  } catch (error) {
    console.error(`Error executing !${commandName}:`, error);
    message.reply(await t(message.guild.id, 'common.error')).catch(console.error);
  }
});

client.once('clientReady', () => {
  console.log(`Bot ${client.user!.tag} is online.`);
  console.log(`Commands loaded: ${commands.size}`);

  const guilds = client.guilds.cache.map((guild) => `${guild.name} [${guild.id}]`).join(', ');
  console.log(`Guilds joined (${client.guilds.cache.size}): ${guilds || 'NONE'}`);

  startGvgScheduler(client);
  startAuctionWatcher(client);
});

// ==========================================
// START: Connect to DB, then login
// ==========================================
async function start() {
  if (!process.env.DISCORD_TOKEN) {
    throw new Error('DISCORD_TOKEN is not defined in .env');
  }
  await connectDB();
  await client.login(process.env.DISCORD_TOKEN);
}

start().catch((err) => {
  console.error('Failed to start bot:', err);
  process.exit(1);
});
