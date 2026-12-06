import { Schema, model } from 'mongoose';

export interface IAuctionProfile {
  guildId: string;
  userId: string;
  faction: string;
  mode: string;
}

const auctionProfileSchema = new Schema<IAuctionProfile>({
  guildId: { type: String, required: true },
  userId: { type: String, required: true },
  faction: { type: String, required: true },
  mode: { type: String, required: true },
});

auctionProfileSchema.index({ guildId: 1, userId: 1 }, { unique: true });

export default model<IAuctionProfile>('AuctionProfile', auctionProfileSchema);
