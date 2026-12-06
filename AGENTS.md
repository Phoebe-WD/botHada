# BotHada

Discord bot for server configuration: reaction roles, welcome system, recurring GvG events with job sign-ups and WoW Forever auction house price alerts.

## Stack

- TypeScript with discord.js v14
- MongoDB with Mongoose (data persistence)
- Environment variables with dotenv (`.env`)
- i18n system with per-guild language support (es/en)
- Luxon for timezone-aware scheduling (IANA zones, DST-safe)

## Structure

```
src/
  index.ts                  → Entry point: connects to DB, loads commands/events, logs in
  types.ts                  → Shared interfaces (BotCommand, BotEvent, data types)
  utils/
    database.ts             → MongoDB connection (connectDB)
    config.ts               → Data access layer (loadRoles, findRoleByEmoji, saveRole, loadWelcome, GvG functions, etc.)
    i18n.ts                 → t(guildId, key, vars) async translation function
    gvgJobs.ts              → Ragnarok job catalog (keys, groups, default emojis)
    gvgEmbed.ts             → Builds the GvG event embed and its button rows
    gvgScheduler.ts         → Recurrence tick: materialize, post, remind, close
    auctionHouses.ts        → WoW Forever faction × mode → auction house id
    goldFormat.ts           → parsePrice / formatPrice (gold, silver, copper)
    wowAuctionApi.ts        → Blizzard OAuth + Forever auction/item endpoints
    auctionWatcher.ts       → Polls watched houses and posts price alerts
  models/                   → Mongoose schemas
    RoleBinding.ts          → emoji-to-role mappings per guild
    WelcomeConfig.ts        → welcome settings per guild
    GuildConfig.ts          → guild settings (language, auction alerts channel)
    GvgSchedule.ts          → recurring GvG config per guild
    GvgEvent.ts             → individual GvG event + sign-ups
    AuctionProfile.ts       → a member's WoW Forever faction + mode, per guild
    WishlistItem.ts         → a member's watched item + max price
  commands/                 → One file per command, exports default BotCommand
    setup.ts
    link.ts
    unlink.ts
    panel.ts
    help.ts                 → aliases: ['info']
    welcome.ts              → subcommands: channel, message, image, color, test, view, reset
    language.ts             → aliases: ['lang']
    gvg.ts                  → subcommands: setup, config, reset, create, list, cancel, emoji
    wowlist.ts              → subcommands: config, add, remove, list, reset, channel, test
  events/                   → One file per event, exports default BotEvent
    messageReactionAdd.ts
    messageReactionRemove.ts
    guildMemberAdd.ts
    interactionCreate.ts    → GvG sign-up buttons (ignores slash commands, handled in index.ts)
locales/                    → Translation files
  es.json                   → Spanish translations
  en.json                   → English translations
docs/                       → Landing page and legal pages
  index.html                → Main landing page
  style.css                 → Landing page styles
  i18n.js                   → Client-side i18n for landing page (ES/EN)
  assets/                   → Bot logo source + favicon (32px) and apple-touch-icon (180px)
  legal/
    terms-of-service.html   → Terms of Service
    privacy-policy.html     → Privacy Policy
    style.css               → Shared legal pages styles
    i18n-legal.js           → Client-side i18n for legal pages (ES/EN)
dist/                       → Compiled JS output (gitignored)
.env                        → Secrets (do not commit)
.env.example                → Template for .env
discloud.config             → Discloud hosting config (build, start, RAM, Node version)
```

## Adding a new command

Create a file in `src/commands/` with this structure:

```ts
import { PermissionsBitField } from 'discord.js';
import { t } from '../utils/i18n';
import { BotCommand } from '../types';

const command: BotCommand = {
  name: 'commandname',
  // aliases: ['alias1'],  // optional
  async execute(message, args, client) {
    const gid = message.guild!.id;
    // use await t(gid, 'key') for all user-facing text
  },
};

export default command;
```

The command is registered automatically on bot startup.

## Adding a new event

Create a file in `src/events/` with this structure:

```ts
import { BotEvent } from '../types';

const event: BotEvent = {
  name: 'eventName',  // discord.js event name
  async execute(...args: unknown[]) {
    // cast args to their proper types
  },
};

export default event;
```

## Adding a new Mongoose model

Create a file in `src/models/` and add corresponding functions in `src/utils/config.ts`.

## i18n (translations)

All user-facing text must go through the translation system:
- Use `await t(guildId, 'section.key')` for simple strings
- Use `await t(guildId, 'section.key', { var: value })` for interpolation
- `t()` is async (it reads guild language from MongoDB)
- Add new keys to both `locales/es.json` and `locales/en.json`
- Default language is `es` (Spanish)
- Guilds can switch with `/language es/en` or `!language es/en`

## Bot commands

All require administrator permissions in Discord, except `/help` and `/wowlist` (open to every
member; only `/wowlist channel` and `/wowlist test` check for Administrator at runtime). Use `/command` (slash) or
`!command` (prefix).

- `/setup` - Create predefined roles and voice channels
- `/link <emoji> <@role>` - Link emoji to role
- `/unlink <emoji>` - Remove emoji-role link
- `/panel` - Generate reaction role selection message
- `/welcome channel <#channel>` - Set welcome channel
- `/welcome message <text>` - Set welcome message ({user} to mention)
- `/welcome image <URL>` - Set welcome banner
- `/welcome color <#HEX>` - Set welcome embed color
- `/welcome view` - Show current welcome configuration
- `/welcome test` - Simulate member entry
- `/welcome reset` - Clear all welcome configuration
- `/help` / `/info` - Help panel
- `/language <es/en>` / `/lang` - Change bot language per server
- `/gvg setup <#channel> <days> <time>` - Configure the recurring GvG schedule
- `/gvg config` - Show the current GvG schedule
- `/gvg reset` - Delete the recurring schedule (posted events are kept)
- `/gvg create <date> <time>` - Create and post a one-off event
- `/gvg list` - List upcoming events with their IDs
- `/gvg cancel <id>` - Cancel an upcoming event
- `/gvg emoji <job> <emoji>` - Override the emoji shown for a job
- `/wowlist config <faction> <mode>` - Set the member's WoW Forever auction house
- `/wowlist add <item> <price>` - Watch an item (ID or Wowhead link) below a price
- `/wowlist remove <item>` - Stop watching an item
- `/wowlist list` - Show the member's wishlist and auction house
- `/wowlist reset` - Delete the member's auction profile and whole wishlist
- `/wowlist channel <#channel>` - (Admin) Channel where alerts are posted
- `/wowlist test` - (Admin) Post a sample alert in the alerts channel

## GvG events module

Recurring event system with one-click job sign-ups, modelled on Raid-Helper.

**Classes** (`utils/gvgJobs.ts`) — the 14 Ragnarok Origin Classic **second jobs**, each carrying its
`base` (the first job it branches from) and its `group`. Grouping is per second job, not per base,
because branches of the same base diverge in role — Hunter is dps while Bard/Dancer is support, and
Monk is dps while Priest is support. Default emojis are Unicode; `/gvg emoji` overrides them with
server custom emotes. Every key and emoji must stay unique.

**Sign-up components** — 2 action rows: a string select menu with the 14 classes (each option shows
`base · group` as its description), then the buttons `Quizás` / `No voy`.

Picking a class is the "I'm in" action: it sets the user to attending with that class. There is
deliberately **no separate "I'm in" button** — it would be a no-op for anyone who already picked a
class, and a class-less yes defeats the point of tracking the GvG composition. The two status
buttons only change the status and **keep the class the user already picked**, so a member who
marks `Quizás` and later re-picks their class keeps a consistent roster entry.

There is also **no "leave" button**: opting out is `No voy`, which keeps the member visible in the
declined list — useful for a guild roster. Sign-ups are therefore never erased from the UI, only
moved between the three statuses.

The `customId` format is `gvg:<eventId>:<action>`, where the select menu uses the literal action
`job`. The handler still accepts the legacy `yes` and `leave` actions so buttons on already-posted
messages keep working.

*Sin clase elegida* now only collects sign-ups whose stored class key is no longer in the catalog.

A sign-up whose stored class key is not in the catalog (left over from an older catalog) is treated
as attending without a class rather than disappearing from the roster.

**Embed** — class fields render only when at least one member picked that class, so the embed stays
compact with 14 classes. The Tank / DPS / Support counters always render.

**Scheduler** (`utils/gvgScheduler.ts`) — started from `clientReady` in `index.ts`, ticks every
60s and runs four steps in order: materialize occurrences from the schedule, post events due for
publishing, send reminders, close events that already started (buttons disabled).

State lives in MongoDB, not in memory — flags `posted`, `remindersSent[]` and `closed` make every
step idempotent, so a container restart never double-posts or skips a reminder. The scheduler
requires the bot to run 24/7; with the bot offline no event is posted and no button responds.

**Timezones** — schedules store an IANA zone (e.g. `America/Santiago`), never a fixed UTC offset,
so DST transitions are handled by Luxon. Event dates render as Discord dynamic timestamps, so each
member sees the time in their own local zone.

**`/gvg setup` replaces the whole schedule.** Optional arguments left out are cleared, not kept —
`saveGvgSchedule` takes an `unset` list because Mongoose silently drops `undefined` values from
`$set`, which would otherwise make it impossible to remove a mention role or description.

**Mentions** — always build them with `formatMention(guildId, roleId)`. The `@everyone` role shares
its id with the guild and Discord does not notify on `<@&id>` for it, only on the literal
`@everyone` text (which also renders as `@@everyone` when built as a role mention).

## WoW Forever auction alerts

Members watch items on the WoW Forever auction house and get pinged in the guild's alerts channel
when one is listed at or below their price.

**API** — Blizzard Game Data API, not officially documented for Forever; everything below was
verified against the live API in Dec 2026. OAuth client credentials (`BLIZZARD_CLIENT_ID`,
`BLIZZARD_CLIENT_SECRET`, `BLIZZARD_REGION`); without them the watcher does not start and
`/wowlist add` refuses. Namespaces are `dynamic-forever-{region}` (auctions) and
`static-forever-{region}` (item names, `es_MX` / `en_US`).
- `/data/wow/ruleset/{id}/auctions/{house}` → items, `buyout` in copper per listing.
- `/data/wow/ruleset/{id}/auctions/{house}/commodities` → materials under the key `auctions`
  (not `commodities`), `unit_price` in copper.
- The ruleset in the path does not filter anything: every ruleset serves identical data per
  house id, so the code always uses ruleset 2.
- Houses: 110/111 Alliance PvP/Normal, 113/114 Horde, 116/117 Blackwater, 119–121 RP,
  123–125 RP-PvP (alliance, horde, neutral). Hardcore houses 112/115/118 come back empty and are
  not offered. The PvP vs Normal order within a faction comes from community mapping.
- `If-Modified-Since` returns 304, so the watcher polls every 10 min and only downloads when the
  hourly snapshot changed. A busy house is ~18 MB of items + ~10 MB of commodities; houses are
  processed one at a time to fit Discloud's 512 MB.
- Many item ids return 404 from the static item endpoint, so the item name is optional and items
  are added by id, never searched by name.
- `/data/wow/media/item/{id}` (static) returns the icon (56px, `render.worldofwarcraft.com`), and
  it works even for items whose `/data/wow/item/{id}` is 404. Alerts are embeds with the icon as
  thumbnail; the mention goes in the message content because Discord never pings from an embed.

**Profile** — faction and mode live on `AuctionProfile`, not on each item: the house is derived
at check time, so switching faction moves the whole wishlist. Changing the profile clears
`lastNotifiedPrice` because prices from another house are not comparable.

**Anti-spam** — an alert fires when the lowest price is ≤ the max and either nothing was notified
yet or it dropped below the last notified price. When the price rises above the max or the item
disappears, `lastNotifiedPrice` is cleared so the next drop alerts again. Bid-only auctions (no
`buyout`) are ignored. Items are matched by `item.id` only; bonus-list variants are not
distinguished.

**Test alert** — `/wowlist test` goes through `deliverAlert`, the same function the watcher uses,
with a "test" preface line, so the preview always matches real alerts and also proves the bot can
post in the alerts channel. It uses item 2589 and the admin's profile (Horde · Normal if unset).

**Prices** — `parsePrice` accepts `12g 50s 25c`, `12o 50p 25c` (Spanish client letters), a
single denomination, or plain gold with up to 4 decimals. Silver and copper above 99 are rejected
rather than normalized.

## Development

```bash
npm install
# Copy .env.example to .env and fill in your values
npm run build     # Compile TypeScript
npm start         # Run compiled JS
npm run dev       # Run with ts-node (development)
```

## Conventions

- Dual command support: `/` (slash commands) and `!` (prefix)
- **All code in English**: file names, function names, variable names, comments, type names
- User-facing text NEVER hardcoded — always use `await t()` from `utils/i18n.ts`
- All translations in `locales/es.json` and `locales/en.json`
- One file per command, one file per event
- Commands with multiple actions use subcommands (e.g., !welcome channel/message/view)
- Data access goes through `utils/config.ts`, never import models directly in commands
- All data functions are async (MongoDB)
- Use TypeScript interfaces from `types.ts` for all exports (BotCommand, BotEvent)
- Export commands and events as `export default`
- **AGENTS.md must mirror CLAUDE.md** — whenever CLAUDE.md is updated, apply the same changes to AGENTS.md so both files stay in sync
