import { Schema, model } from 'mongoose';

export interface IGvgSignup {
  userId: string;
  status: string;
  job?: string;
}

export interface IGvgEvent {
  guildId: string;
  channelId: string;
  messageId?: string;
  title: string;
  description?: string;
  startsAt: Date;
  mentionRoleId?: string;
  scheduleKey?: string;
  signups: IGvgSignup[];
  remindersSent: number[];
  posted: boolean;
  closed: boolean;
}

const gvgSignupSchema = new Schema<IGvgSignup>(
  {
    userId: { type: String, required: true },
    status: { type: String, required: true },
    job: String,
  },
  { _id: false },
);

const gvgEventSchema = new Schema<IGvgEvent>({
  guildId: { type: String, required: true },
  channelId: { type: String, required: true },
  messageId: String,
  title: { type: String, required: true },
  description: String,
  startsAt: { type: Date, required: true },
  mentionRoleId: String,
  scheduleKey: String,
  signups: { type: [gvgSignupSchema], default: [] },
  remindersSent: { type: [Number], default: [] },
  posted: { type: Boolean, default: false },
  closed: { type: Boolean, default: false },
});

gvgEventSchema.index({ scheduleKey: 1 }, { unique: true, sparse: true });
gvgEventSchema.index({ guildId: 1, startsAt: 1 });

export default model<IGvgEvent>('GvgEvent', gvgEventSchema);
