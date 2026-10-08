import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MongoClient, ObjectId } from 'mongodb';

// This one-time import deliberately targets only the requested development DB.
const databaseName = 'swchoiceDev';
const source = fileURLToPath(new URL('../swchoice_price.xlsx', import.meta.url));
const sourceHash = createHash('sha256').update(readFileSync(source)).digest('hex');
const rows = JSON.parse(execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', fileURLToPath(new URL('./read-price-workbook.ps1', import.meta.url)), '-Path', source], { encoding: 'utf8' }).replace(/^\uFEFF/, ''));
const header = rows.shift();
if (header.A !== '품명' || header.B !== '출하가' || header.C !== '내 원가' || header.D !== '판매가') throw new Error('Unexpected workbook columns');
const args = new Set(process.argv.slice(2));
const allowed = new Set(['--apply', '--check', '--round', '--floor', '--correct-two-prices']);
if ([...args].some(arg => !allowed.has(arg)) || args.has('--round') && args.has('--floor')) throw new Error('Invalid import options');
const correction = args.has('--correct-two-prices');
const rounding = args.has('--round') ? Math.round : args.has('--floor') ? Math.floor : null;
const corrections = { 'AB-인디40': 2430, 'AB-뮤즈40': 2740 };
const names = new Set();
const pending = [];
const products = rows.map(row => {
  const name = String(row.A).trim();
  if (!name || names.has(name)) throw new Error(`Duplicate or missing product name at row ${row.row}`);
  names.add(name);
  for (const key of ['B', 'C', 'D']) if (!Number.isFinite(row[key]) || row[key] < 0) throw new Error(`Invalid price at ${key}${row.row}`);
  if (Math.abs(row.C - row.B * 0.85) > 0.00001) throw new Error(`Unexpected discount formula result at C${row.row}`);
  let headOfficeCost = row.B;
  let purchaseCost = row.C;
  if (name in corrections && headOfficeCost < 10) {
    if (correction) { headOfficeCost = corrections[name]; purchaseCost = headOfficeCost * 0.85; }
    else pending.push({ row: row.row, name, issue: 'Confirm suspicious shipment price', value: row.B });
  }
  if (!rounding && [headOfficeCost, purchaseCost, row.D].some(n => !Number.isInteger(n))) pending.push({ row: row.row, name, issue: 'Choose integer price rounding' });
  const convert = rounding ?? (n => n);
  return { name, specification: '', brand: '미지정', headOfficeCost: convert(headOfficeCost), purchaseCost: convert(purchaseCost), defaultSalePrice: convert(row.D), isActive: true,
    priceImport: { source: 'swchoice_price.xlsx', sheet: 'Sheet1', row: row.row, sha256: sourceHash, original: { headOfficeCost: row.B, purchaseCost: row.C, defaultSalePrice: row.D }, rounding: args.has('--round') ? 'round' : args.has('--floor') ? 'floor' : 'none', corrected: correction && name in corrections } };
});
console.log(JSON.stringify({ database: databaseName, products: products.length, sourceHash, pending, samples: products.filter((_, i) => [0, 85, 88, 122].includes(i)) }, null, 2));
if (!args.has('--apply') && !args.has('--check')) process.exit(0);
if (args.has('--apply') && pending.length) throw new Error('Resolve price decisions before applying');
if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required');
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
try {
  await client.connect();
  const db = client.db(databaseName);
  if (args.has('--check')) {
    const existing = await db.collection('products').find({ name: { $in: [...names] } }, { projection: { name: 1, priceImport: 1 } }).toArray();
    console.log(JSON.stringify({ database: databaseName, existingProducts: await db.collection('products').countDocuments(), matchingProducts: existing }));
    process.exitCode = 0;
  } else {
  const session = client.startSession();
  let inserted = 0;
  let skipped = 0;
  try {
    await session.withTransaction(async () => {
      inserted = 0; skipped = 0;
      for (const product of products) {
        const existing = await db.collection('products').find({ name: product.name }, { session }).toArray();
        if (existing.length) {
          if (existing.length !== 1 || existing[0].priceImport?.sha256 !== sourceHash) throw new Error(`Existing product conflict: ${product.name}`);
          const saved = existing[0];
          for (const key of ['headOfficeCost', 'purchaseCost', 'defaultSalePrice']) if (saved[key] !== product[key]) throw new Error(`Existing price differs: ${product.name}`);
          skipped++; continue;
        }
        const now = new Date();
        const productId = new ObjectId();
        await db.collection('products').insertOne({ _id: productId, ...product, createdAt: now, updatedAt: now }, { session });
        await db.collection('productVariants').insertOne({ productId, colorName: '기본', normalizedColorName: '기본', openingStock: 0, lowStockThreshold: 5, isActive: true, createdAt: now, updatedAt: now }, { session });
        inserted++;
      }
    });
  } finally { await session.endSession(); }
  const saved = await db.collection('products').find({ 'priceImport.sha256': sourceHash }).toArray();
  if (saved.length !== products.length) throw new Error('Imported product count mismatch');
  for (const expected of products) {
    const actual = saved.find(p => p.name === expected.name);
    for (const key of ['headOfficeCost', 'purchaseCost', 'defaultSalePrice']) if (actual?.[key] !== expected[key]) throw new Error(`Verification failed: ${expected.name}`);
  }
  const variants = await db.collection('productVariants').countDocuments({ productId: { $in: saved.map(p => p._id) } });
  if (variants < products.length) throw new Error('Missing imported variants');
  console.log(JSON.stringify({ database: databaseName, inserted, skipped, verifiedProducts: saved.length, variants }));
  }
} finally { await client.close(); }
