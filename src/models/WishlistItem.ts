import { Schema, model } from 'mongoose';

export interface IWishlistItem {
  guildId: string;
  userId: string;
  itemId: number;
  itemName?: string;
  maxPrice: number;
  lastNotifiedPrice?: number;
}

const wishlistItemSchema = new Schema<IWishlistItem>({
  guildId: { type: String, required: true },
  userId: { type: String, required: true },
  itemId: { type: Number, required: true },
  itemName: String,
  maxPrice: { type: Number, required: true },
  lastNotifiedPrice: Number,
});

wishlistItemSchema.index({ guildId: 1, userId: 1, itemId: 1 }, { unique: true });

export default model<IWishlistItem>('WishlistItem', wishlistItemSchema);
