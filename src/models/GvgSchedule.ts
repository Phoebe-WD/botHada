import { Schema, model } from 'mongoose';

export interface IGvgSchedule {
  guildId: string;
  channelId: string;
  title: string;
  description?: string;
  weekdays: number[];
  time: string;
  timezone: string;
  reminderOffsets: number[];
  postBeforeHours: number;
  mentionRoleId?: string;
  jobEmojis?: Map<string, string>;
  enabled: boolean;
}

const gvgScheduleSchema = new Schema<IGvgSchedule>({
  guildId: { type: String, required: true, unique: true },
  channelId: { type: String, required: true },
  title: { type: String, required: true },
  description: String,
  weekdays: { type: [Number], required: true },
  time: { type: String, required: true },
  timezone: { type: String, required: true },
  reminderOffsets: { type: [Number], default: [180, 60] },
  postBeforeHours: { type: Number, default: 72 },
  mentionRoleId: String,
  jobEmojis: { type: Map, of: String, default: {} },
  enabled: { type: Boolean, default: true },
});

export default model<IGvgSchedule>('GvgSchedule', gvgScheduleSchema);
