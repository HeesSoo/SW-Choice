import { MongoClient } from 'mongodb';
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
try {
  const db = client.db('swchoiceDev');
  console.log(JSON.stringify({ database: db.databaseName, purchases: await db.collection('purchases').aggregate([
    { $group: { _id: { type: '$inputType', status: '$status' }, count: { $sum: 1 }, quantity: { $sum: '$quantity' } } },
  ]).toArray(), recent: await db.collection('purchases').find({}, { projection: { productId: 1, productVariantId: 1, inputType: 1, status: 1, quantity: 1, 'productSnapshot.name': 1, 'variantSnapshot.colorName': 1 } }).sort({ createdAt: -1 }).limit(5).toArray() }, null, 2));
} finally { await client.close(); }
