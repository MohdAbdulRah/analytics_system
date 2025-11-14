require('dotenv').config();
const express = require('express');
const { MongoClient } = require('mongodb');

const app = express();
const mongoUrl = process.env.MONGODB_URI || 'mongodb://localhost:27017/analytics';
let db;

async function connectMongo() {
  const client = new MongoClient(mongoUrl);
  await client.connect();
  db = client.db();
  console.log('Reporting API connected to MongoDB');
}

app.get('/stats', async (req, res) => {
  try {
    const { site_id, date } = req.query;
    if (!site_id) {
      return res.status(400).json({ error: 'site_id is required' });
    }

    const match = { site_id };
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      match.date = date;
    }

    const pipeline = [
      { $match: match },
      {
        $group: {
          _id: { site_id: "$site_id", date: "$date", path: "$path", user_id: "$user_id" },
          path: { $first: "$path" },
          date: { $first: "$date" }
        }
      },
      {
        $group: {
          _id: { date: "$date", path: "$path" },
          views: { $sum: 1 },
          users: { $addToSet: "$_id.user_id" },
          date: { $first: "$date" },
          path: { $first: "$path" }
        }
      },
      {
        $group: {
          _id: "$date",
          total_views: { $sum: "$views" },
          unique_users: { $sum: { $size: "$users" } },
          paths: {
            $push: { path: "$path", views: "$views" }
          }
        }
      },
      {
        $project: {
          site_id,
          date: "$_id",
          total_views: 1,
          unique_users: 1,
          top_paths: {
            $sortArray: {
              input: "$paths",
              sortBy: { views: -1 }
            }
          },
          _id: 0
        }
      },
      {
        $project: {
          "top_paths": { $slice: ["$top_paths", 3] }
        }
      }
    ];

    const result = await db.collection('events').aggregate(pipeline).toArray();
    const stats = result[0] || {
      site_id,
      date: date || new Date().toISOString().split('T')[0],
      total_views: 0,
      unique_users: 0,
      top_paths: []
    };

    res.json(stats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

connectMongo().then(() => {
  const PORT = 3002;
  app.listen(PORT, () => {
    console.log(`Reporting API running on :${PORT}`);
  });
});