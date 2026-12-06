# BotHada

Discord bot for server configuration. Reaction roles, welcome system, recurring GvG events with job sign-ups, WoW Forever auction house price alerts, and per-server language support.

<!-- DOCS-IGNORE:start -->
<!-- ALL-CONTRIBUTORS-BADGE:START - Do not remove or modify this section -->
[![All Contributors](https://img.shields.io/badge/all_contributors-1-orange.svg?style=flat-square)](#contributors-)
<!-- ALL-CONTRIBUTORS-BADGE:END -->
<!-- DOCS-IGNORE:end -->

## Stack

- TypeScript with discord.js v14
- MongoDB with Mongoose 9
- Luxon for timezone-aware scheduling
- i18n (Spanish / English)

## Requirements

- Node.js v24+
- MongoDB Atlas account (or local MongoDB)
- Discord bot with intents: Guilds, Guild Messages, Message Content, Guild Members, Guild Message Reactions

## Setup

```bash
npm install
cp .env.example .env
# Fill in DISCORD_TOKEN and MONGODB_URI in .env
npm run build
npm start
```

### Development

```bash
npm run dev    # Run with ts-node (no build needed)
```

The bot loads `.env.production` first and falls back to `.env`.

### Deployment (Discloud)

The bot is hosted on [Discloud](https://discloud.com) through its GitHub integration: every push
to `master` redeploys it automatically. `discloud.config` runs `npm run build` and then
`npm run start`. Secrets (`DISCORD_TOKEN`, `CLIENT_ID`, `MONGODB_URI`, `BLIZZARD_CLIENT_ID`,
`BLIZZARD_CLIENT_SECRET`, `BLIZZARD_REGION`) are set in the app's
variables on Discloud, never committed. RAM changes must be made in the app settings: Discloud
only reads `RAM` from `discloud.config` when the app is created.

## Commands

All commands require Administrator permissions, except `/help` and `/wowlist` (only
`/wowlist channel` and `/wowlist test` are admin-only). Use `/command` (slash) or `!command` (prefix).

| Command | Description |
|---------|-------------|
| `/setup` | Create predefined roles and voice channels |
| `/link <emoji> <@role>` | Link an emoji to a role |
| `/unlink <emoji>` | Remove an emoji-role link |
| `/panel` | Generate the reaction role selection panel |
| `/welcome channel <#channel>` | Set the welcome channel |
| `/welcome message <text>` | Set welcome message (`{user}` to mention) |
| `/welcome image <URL>` | Set welcome banner |
| `/welcome color <#HEX>` | Set welcome embed color |
| `/welcome view` | Show current welcome configuration |
| `/welcome test` | Simulate a new member entry |
| `/welcome reset` | Clear all welcome configuration |
| `/gvg setup <#channel> <days> <time>` | Configure the recurring GvG schedule |
| `/gvg config` | Show the current GvG schedule |
| `/gvg create <date> <time>` | Create and post a one-off event |
| `/gvg list` | List upcoming events with their IDs |
| `/gvg cancel <id>` | Cancel an upcoming event |
| `/gvg emoji <job> <emoji>` | Override the emoji shown for a job |
| `/gvg reset` | Delete the recurring schedule |
| `/wowlist config <faction> <mode>` | Choose your WoW Forever auction house |
| `/wowlist add <ID / Wowhead link> <price>` | Get alerted when an item drops to your price |
| `/wowlist remove <item>` | Remove an item from your wishlist |
| `/wowlist list` | Show your wishlist and auction house |
| `/wowlist reset` | Delete your auction profile and whole wishlist |
| `/wowlist channel <#channel>` | (Admin) Channel where price alerts are posted |
| `/wowlist test` | (Admin) Post a sample alert in the alerts channel |
| `/language <es/en>` | Change bot language per server |
| `/help` | Show the help panel |

## GvG events

Recurring events with one-click job sign-ups for Ragnarok Origin Classic, modelled on Raid-Helper.

Members pick their class from a dropdown with the 14 second jobs (Knight, Crusader, Hunter,
Bard/Dancer, Wizard, Sage, Priest, Monk, Blacksmith, Alchemist, Assassin, Rogue, Summoner,
Gunslinger). Picking a class is what confirms attendance, so the roster always knows both who is
coming and as what. The buttons `Quizás` / `No voy` adjust the status afterwards. The embed updates
live with the roster grouped into Tank / DPS / Support.

Classes are grouped per second job rather than per base job, because branches diverge in role:
Hunter is DPS while Bard/Dancer is Support, and Monk is DPS while Priest is Support. Changing your
status keeps the class you picked. To opt out, press `No voy`: you stay visible in the declined
list, so the roster always shows who answered.

```bash
/gvg setup channel:#gvg days:mar,jue,dom time:19:45 timezone:America/Santiago reminders:180,60
```

Schedules store an IANA timezone rather than a fixed UTC offset, so DST transitions are handled
automatically. Event times render as Discord dynamic timestamps, so each member sees their own
local time.

**Requires the bot to run 24/7.** The scheduler ticks every 60 seconds to post events, send
reminders and close sign-ups; while the bot is offline no event is posted and no button responds.
State lives in MongoDB, so restarts never double-post or skip a reminder.

## WoW Forever auction alerts

Members keep a personal wishlist of items with a target price and get pinged in the server's
alerts channel when the item is listed at or below it.

```bash
/wowlist config faction:Horde mode:Normal
/wowlist add item:2589 price:12g 50s
```

Prices accept the in-game format (`12g 50s 25c`, or `12o 50p 25c` as the Spanish client writes
it), a single denomination (`50s`), or plain gold (`12.5`). Items are added by ID or Wowhead link.

Data comes from Blizzard's Game Data API for WoW: Forever, which publishes a snapshot of each
auction house about once an hour. The API is not officially documented yet, so its endpoints may
change. Requires a free API client from [develop.battle.net](https://develop.battle.net) set in
`BLIZZARD_CLIENT_ID` / `BLIZZARD_CLIENT_SECRET`; without them the alerts stay disabled.

## License

ISC

## Contributors ⭐

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<table>
  <tr>
    <td align="center"><a href="https://github.com/Phoebe-WD"><img src="https://avatars.githubusercontent.com/u/68600680?v=4" width="100px;" alt=""/><br /><sub><b>Phoebe Sttefi Wilckens Díaz</b></sub></a><br />💻 📖</td>
  </tr>
</table>
<!-- markdownlint-enable -->
<!-- prettier-ignore-end -->
<!-- ALL-CONTRIBUTORS-LIST:END -->

<!-- DOCS-IGNORE:end -->