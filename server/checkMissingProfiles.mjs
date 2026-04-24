import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

const [catalog] = await conn.execute('SELECT DISTINCT brand FROM bar_items ORDER BY brand');
const [profiles] = await conn.execute('SELECT DISTINCT brand FROM tequila_profiles ORDER BY brand');

const catalogBrands = catalog.map(r => r.brand.toUpperCase().trim());
const profileBrands = new Set(profiles.map(r => r.brand.toUpperCase().trim()));

const missing = catalogBrands.filter(b => !profileBrands.has(b));
console.log('Catalog brands total:', catalogBrands.length);
console.log('Profile brands total:', profileBrands.size);
console.log('Missing brands:', missing);

// Also check total item counts
const [catalogItems] = await conn.execute('SELECT COUNT(*) as c FROM bar_items');
const [profileItems] = await conn.execute('SELECT COUNT(*) as c FROM tequila_profiles');
console.log('Total catalog items:', catalogItems[0].c);
console.log('Total profile items:', profileItems[0].c);

await conn.end();
