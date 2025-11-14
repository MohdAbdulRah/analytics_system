require('dotenv').config();
const { Worker } = require('bullmq');
const Redis = require('ioredis');
const { MongoClient } = require('mongodb');

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
const mongoUrl = process.env.MONGODB_URI || 'mongodb://localhost:27017/analytics';
let db;

async function connectMongo() {
  const client = new MongoClient(mongoUrl);
  await client.connect();
  db = client.db();
  console.log('Processor connected to MongoDB');
}

const worker = new Worker('analytics-events', async (job) => {
  const event = job.data;

  // Extract date
  const date = event.timestamp.split('T')[0];

  // Prepare update
  const filter = {
    site_id: event.site_id,
    date: date,
    path: event.path,
    user_id: event.user_id
  };

  const update = {
    $setOnInsert: {
      site_id: event.site_id,
      date: date,
      path: event.path,
      user_id: event.user_id,
      event_type: event.event_type,
      timestamp: event.timestamp
    }
  };

  await db.collection('events').updateOne(filter, update, { upsert: true });
}, {
  connection: redis,
  concurrency: 10
});

worker.on('completed', (job) => console.log(`Processed event for ${job.data.user_id}`));
worker.on('failed', (job, err) => console.error(`Job failed:`, err));

connectMongo().catch(console.error);

console.log('Processor worker started...');