import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const CRITERIA = [
  // Punctuality & Attendance (15 points)
  { category: "Punctuality & Attendance", name: "Arrives on time for scheduled shifts", sortOrder: 1 },
  { category: "Punctuality & Attendance", name: "Returns from breaks on time", sortOrder: 2 },
  { category: "Punctuality & Attendance", name: "Follows call-off procedures properly", sortOrder: 3 },
  { category: "Punctuality & Attendance", name: "Ready to work at shift start (uniform, station prepped)", sortOrder: 4 },
  { category: "Punctuality & Attendance", name: "Does not leave early without manager approval", sortOrder: 5 },
  { category: "Punctuality & Attendance", name: "Maintains consistent attendance record", sortOrder: 6 },
  { category: "Punctuality & Attendance", name: "Covers shifts when needed or finds replacement", sortOrder: 7 },
  { category: "Punctuality & Attendance", name: "Communicates schedule conflicts in advance", sortOrder: 8 },
  { category: "Punctuality & Attendance", name: "Clocks in/out accurately", sortOrder: 9 },
  { category: "Punctuality & Attendance", name: "Available for scheduled meetings and training", sortOrder: 10 },
  { category: "Punctuality & Attendance", name: "Does not have excessive tardiness", sortOrder: 11 },
  { category: "Punctuality & Attendance", name: "Stays until end-of-shift duties are complete", sortOrder: 12 },
  { category: "Punctuality & Attendance", name: "Flexible with schedule changes when possible", sortOrder: 13 },
  { category: "Punctuality & Attendance", name: "Notifies management of any expected delays", sortOrder: 14 },
  { category: "Punctuality & Attendance", name: "Maintains reliable transportation", sortOrder: 15 },

  // Customer Service (20 points)
  { category: "Customer Service", name: "Greets guests warmly within 30 seconds", sortOrder: 16 },
  { category: "Customer Service", name: "Makes eye contact and smiles", sortOrder: 17 },
  { category: "Customer Service", name: "Uses guest's name when possible", sortOrder: 18 },
  { category: "Customer Service", name: "Anticipates guest needs before being asked", sortOrder: 19 },
  { category: "Customer Service", name: "Handles complaints professionally and calmly", sortOrder: 20 },
  { category: "Customer Service", name: "Follows up to ensure guest satisfaction", sortOrder: 21 },
  { category: "Customer Service", name: "Upsells appropriately without being pushy", sortOrder: 22 },
  { category: "Customer Service", name: "Describes menu items accurately and enthusiastically", sortOrder: 23 },
  { category: "Customer Service", name: "Accommodates dietary restrictions and allergies", sortOrder: 24 },
  { category: "Customer Service", name: "Checks back within 2 minutes of food delivery", sortOrder: 25 },
  { category: "Customer Service", name: "Maintains appropriate table visit frequency", sortOrder: 26 },
  { category: "Customer Service", name: "Processes payments accurately and promptly", sortOrder: 27 },
  { category: "Customer Service", name: "Thanks guests and invites them to return", sortOrder: 28 },
  { category: "Customer Service", name: "Handles large parties effectively", sortOrder: 29 },
  { category: "Customer Service", name: "Manages wait times with communication", sortOrder: 30 },
  { category: "Customer Service", name: "Resolves issues without manager intervention when appropriate", sortOrder: 31 },
  { category: "Customer Service", name: "Maintains positive attitude during busy periods", sortOrder: 32 },
  { category: "Customer Service", name: "Remembers regular customers and preferences", sortOrder: 33 },
  { category: "Customer Service", name: "Provides accurate wait time estimates", sortOrder: 34 },
  { category: "Customer Service", name: "Handles to-go orders efficiently", sortOrder: 35 },

  // Cleanliness & Hygiene (15 points)
  { category: "Cleanliness & Hygiene", name: "Maintains clean and organized workstation", sortOrder: 36 },
  { category: "Cleanliness & Hygiene", name: "Follows proper handwashing procedures", sortOrder: 37 },
  { category: "Cleanliness & Hygiene", name: "Wears clean, proper uniform", sortOrder: 38 },
  { category: "Cleanliness & Hygiene", name: "Keeps dining area clean and presentable", sortOrder: 39 },
  { category: "Cleanliness & Hygiene", name: "Follows food safety temperature guidelines", sortOrder: 40 },
  { category: "Cleanliness & Hygiene", name: "Properly stores and labels food items", sortOrder: 41 },
  { category: "Cleanliness & Hygiene", name: "Cleans as you go during service", sortOrder: 42 },
  { category: "Cleanliness & Hygiene", name: "Completes opening/closing cleaning checklists", sortOrder: 43 },
  { category: "Cleanliness & Hygiene", name: "Maintains clean restrooms during shift", sortOrder: 44 },
  { category: "Cleanliness & Hygiene", name: "Properly handles and disposes of waste", sortOrder: 45 },
  { category: "Cleanliness & Hygiene", name: "Uses proper sanitizing solutions", sortOrder: 46 },
  { category: "Cleanliness & Hygiene", name: "Keeps personal hygiene to professional standards", sortOrder: 47 },
  { category: "Cleanliness & Hygiene", name: "Reports any health code concerns immediately", sortOrder: 48 },
  { category: "Cleanliness & Hygiene", name: "Maintains clean bar/service equipment", sortOrder: 49 },
  { category: "Cleanliness & Hygiene", name: "Follows FIFO (First In, First Out) rotation", sortOrder: 50 },

  // Sales Performance (15 points)
  { category: "Sales Performance", name: "Meets or exceeds average sales per shift", sortOrder: 51 },
  { category: "Sales Performance", name: "Effectively upsells appetizers and desserts", sortOrder: 52 },
  { category: "Sales Performance", name: "Suggests premium spirits and cocktails", sortOrder: 53 },
  { category: "Sales Performance", name: "Promotes daily specials and features", sortOrder: 54 },
  { category: "Sales Performance", name: "Maintains strong average ticket price", sortOrder: 55 },
  { category: "Sales Performance", name: "Suggests wine/beer pairings with meals", sortOrder: 56 },
  { category: "Sales Performance", name: "Promotes catering services when appropriate", sortOrder: 57 },
  { category: "Sales Performance", name: "Handles split checks and modifications efficiently", sortOrder: 58 },
  { category: "Sales Performance", name: "Minimizes comps and voids", sortOrder: 59 },
  { category: "Sales Performance", name: "Enters orders accurately in POS system", sortOrder: 60 },
  { category: "Sales Performance", name: "Processes gift card sales", sortOrder: 61 },
  { category: "Sales Performance", name: "Contributes to positive online reviews", sortOrder: 62 },
  { category: "Sales Performance", name: "Supports promotional events and campaigns", sortOrder: 63 },
  { category: "Sales Performance", name: "Maintains awareness of inventory/86'd items", sortOrder: 64 },
  { category: "Sales Performance", name: "Achieves personal sales goals", sortOrder: 65 },

  // Product Knowledge (10 points)
  { category: "Product Knowledge", name: "Knows full menu including ingredients", sortOrder: 66 },
  { category: "Product Knowledge", name: "Can describe all tequila brands and categories", sortOrder: 67 },
  { category: "Product Knowledge", name: "Understands cocktail recipes and preparation", sortOrder: 68 },
  { category: "Product Knowledge", name: "Knows wine and beer selections", sortOrder: 69 },
  { category: "Product Knowledge", name: "Can explain cooking methods and preparations", sortOrder: 70 },
  { category: "Product Knowledge", name: "Stays current on menu changes and specials", sortOrder: 71 },
  { category: "Product Knowledge", name: "Understands allergen information", sortOrder: 72 },
  { category: "Product Knowledge", name: "Can recommend dishes based on preferences", sortOrder: 73 },
  { category: "Product Knowledge", name: "Knows pricing without checking menu", sortOrder: 74 },
  { category: "Product Knowledge", name: "Participates in product training sessions", sortOrder: 75 },

  // Professionalism (15 points)
  { category: "Professionalism", name: "Maintains professional demeanor at all times", sortOrder: 76 },
  { category: "Professionalism", name: "Follows dress code and grooming standards", sortOrder: 77 },
  { category: "Professionalism", name: "Uses appropriate language (no profanity)", sortOrder: 78 },
  { category: "Professionalism", name: "Keeps personal phone use to minimum", sortOrder: 79 },
  { category: "Professionalism", name: "Does not engage in gossip or drama", sortOrder: 80 },
  { category: "Professionalism", name: "Accepts feedback constructively", sortOrder: 81 },
  { category: "Professionalism", name: "Follows all company policies and procedures", sortOrder: 82 },
  { category: "Professionalism", name: "Maintains composure under pressure", sortOrder: 83 },
  { category: "Professionalism", name: "Represents the restaurant positively", sortOrder: 84 },
  { category: "Professionalism", name: "Takes initiative without being asked", sortOrder: 85 },
  { category: "Professionalism", name: "Handles cash and tips honestly", sortOrder: 86 },
  { category: "Professionalism", name: "Respects management decisions", sortOrder: 87 },
  { category: "Professionalism", name: "Maintains confidentiality of business information", sortOrder: 88 },
  { category: "Professionalism", name: "Shows willingness to learn and improve", sortOrder: 89 },
  { category: "Professionalism", name: "Handles stressful situations without outbursts", sortOrder: 90 },

  // Teamwork & Communication (10 points)
  { category: "Teamwork & Communication", name: "Communicates clearly with kitchen staff", sortOrder: 91 },
  { category: "Teamwork & Communication", name: "Helps teammates during busy periods", sortOrder: 92 },
  { category: "Teamwork & Communication", name: "Shares relevant information during shift changes", sortOrder: 93 },
  { category: "Teamwork & Communication", name: "Supports new employees during training", sortOrder: 94 },
  { category: "Teamwork & Communication", name: "Participates actively in team meetings", sortOrder: 95 },
  { category: "Teamwork & Communication", name: "Communicates food/drink modifications clearly", sortOrder: 96 },
  { category: "Teamwork & Communication", name: "Assists with side work and shared duties", sortOrder: 97 },
  { category: "Teamwork & Communication", name: "Reports issues to management promptly", sortOrder: 98 },
  { category: "Teamwork & Communication", name: "Works well across different roles/stations", sortOrder: 99 },
  { category: "Teamwork & Communication", name: "Contributes to positive team morale", sortOrder: 100 },
];

async function seed() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL);
  
  for (const slug of ["tipsy-taco", "sangrias"]) {
    // Check if criteria already exist
    const [existing] = await conn.execute(
      "SELECT COUNT(*) as cnt FROM evaluation_criteria WHERE restaurantSlug = ?",
      [slug]
    );
    if (existing[0].cnt > 0) {
      console.log(`${slug}: ${existing[0].cnt} criteria already exist, skipping`);
      continue;
    }
    
    for (const c of CRITERIA) {
      await conn.execute(
        "INSERT INTO evaluation_criteria (restaurantSlug, category, name, sortOrder, isActive) VALUES (?, ?, ?, ?, 1)",
        [slug, c.category, c.name, c.sortOrder]
      );
    }
    console.log(`${slug}: Seeded ${CRITERIA.length} evaluation criteria`);
  }
  
  await conn.end();
  console.log("Done!");
}

seed().catch(console.error);
