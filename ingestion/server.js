require('dotenv').config();
const express = require('express');
const { Queue } = require('bullmq');
const Redis = require('ioredis');

const eventSchema = require('../shared/eventSchema');

const app = express();
app.use(express.json({ limit: '1mb' }));

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
const eventQueue = new Queue('analytics-events', { connection: redis });

// Validate event
function validateEvent(body) {
  const required = ['site_id', 'event_type', 'path', 'user_id', 'timestamp'];
  for (const field of required) {
    if (!body[field]) return false;
  }
  if (!body.timestamp.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)) return false;
  return true;
}

app.post('/event', async (req, res) => {
  try {
    if (!validateEvent(req.body)) {
      return res.status(400).json({ error: 'Invalid event data' });
    }

    // Add to queue immediately
    await eventQueue.add('process-event', req.body, {
      removeOnComplete: true,
      removeOnFail: false
    });

    // Respond instantly
    res.status(200).json({ status: 'accepted' });
  } catch (err) {
    console.error('Ingestion error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Ingestion API running on :${PORT}`);
});