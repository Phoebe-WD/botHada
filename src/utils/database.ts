import mongoose from 'mongoose';

function logConnectionEvents(): void {
  mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected.'));
  mongoose.connection.on('reconnected', () => console.log('MongoDB reconnected.'));
  mongoose.connection.on('error', (error) => console.error('MongoDB connection error:', error));
}

export async function connectDB(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not defined in .env');
  }

  logConnectionEvents();
  await mongoose.connect(uri);
  console.log('Connected to MongoDB.');
}
