import mysql from 'mysql2/promise';

const conn = await mysql.createConnection(process.env.DATABASE_URL);

await conn.execute(`
CREATE TABLE IF NOT EXISTS \`tequila_profiles\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`brand\` varchar(128) NOT NULL,
  \`variant\` varchar(256) NOT NULL,
  \`spiritType\` varchar(64) NOT NULL,
  \`distilleryName\` varchar(256),
  \`nomNumber\` varchar(32),
  \`region\` varchar(128),
  \`agaveType\` varchar(128),
  \`productionMethod\` text,
  \`abv\` decimal(4,2),
  \`ageStatement\` varchar(256),
  \`nose\` text,
  \`palate\` text,
  \`finish\` text,
  \`flavorTags\` varchar(512),
  \`ratingScore\` int,
  \`ratingSource\` varchar(128),
  \`awards\` text,
  \`priceRange\` varchar(64),
  \`funFact\` text,
  \`createdAt\` timestamp NOT NULL DEFAULT (now()),
  \`updatedAt\` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT \`tequila_profiles_id\` PRIMARY KEY(\`id\`)
)
`);

console.log('✅ tequila_profiles table created');
await conn.end();
