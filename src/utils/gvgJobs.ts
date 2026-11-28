import { GvgJob, GvgJobGroup, GvgJobKey } from '../types';

export const GVG_JOBS: GvgJob[] = [
  { key: 'knight', base: 'swordsman', group: 'dps', emoji: '⚔️' },
  { key: 'crusader', base: 'swordsman', group: 'tank', emoji: '🛡️' },
  { key: 'hunter', base: 'archer', group: 'dps', emoji: '🏹' },
  { key: 'bard', base: 'archer', group: 'support', emoji: '🎭' },
  { key: 'wizard', base: 'mage', group: 'dps', emoji: '🔮' },
  { key: 'sage', base: 'mage', group: 'support', emoji: '📘' },
  { key: 'priest', base: 'acolyte', group: 'support', emoji: '🙏' },
  { key: 'monk', base: 'acolyte', group: 'dps', emoji: '👊' },
  { key: 'blacksmith', base: 'merchant', group: 'dps', emoji: '⚒️' },
  { key: 'alchemist', base: 'merchant', group: 'support', emoji: '⚗️' },
  { key: 'assassin', base: 'thief', group: 'dps', emoji: '🗡️' },
  { key: 'rogue', base: 'thief', group: 'dps', emoji: '🌙' },
  { key: 'summoner', base: 'apprentice', group: 'dps', emoji: '🐾' },
  { key: 'gunslinger', base: 'gunslinger', group: 'dps', emoji: '🔫' },
];

export const GVG_JOB_GROUPS: GvgJobGroup[] = ['tank', 'dps', 'support'];

export const GROUP_EMOJIS: Record<GvgJobGroup, string> = {
  tank: '🛡️',
  dps: '⚔️',
  support: '✚',
};

export function findJob(key: string): GvgJob | undefined {
  return GVG_JOBS.find((job) => job.key === key);
}

export function isJobKey(key: string): key is GvgJobKey {
  return GVG_JOBS.some((job) => job.key === key);
}

export function jobEmoji(job: GvgJob, overrides: Record<string, string> = {}): string {
  return overrides[job.key] || job.emoji;
}
