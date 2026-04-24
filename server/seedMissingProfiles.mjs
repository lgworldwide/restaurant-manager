import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

const profiles = [
  // ─── 400 Conejos ─────────────────────────────────────────────────────────────
  {
    brand: '400 Conejos', variant: 'Mezcal', spiritType: 'Mezcal',
    distilleryName: 'Destilería 400 Conejos', nomNumber: 'NOM-O15X',
    region: 'Oaxaca', agaveType: 'Espadín Agave',
    productionMethod: 'Pit-roasted espadín agave, tahona crushed, open-air fermentation, double distilled in copper pot stills',
    abv: 38.00, ageStatement: 'Unaged (Joven)',
    nose: 'Light smoke, fresh agave, citrus, mineral',
    palate: 'Approachable smoke, agave, citrus, mild pepper',
    finish: 'Soft, smoky, medium finish',
    flavorTags: 'smoky,agave,citrus,mineral,approachable',
    ratingScore: 80, ratingSource: 'Tequila Matchmaker',
    priceRange: '$25–$35',
    funFact: '400 Conejos is named after the 400 rabbits (Centzon Totochtin) in Aztec mythology — the gods of drunkenness and excess. It is one of the most affordable entry-level mezcals, designed to introduce new drinkers to the smoky world of Oaxacan mezcal.'
  },

  // ─── 43 (Licor 43) ───────────────────────────────────────────────────────────
  {
    brand: '43', variant: 'Licor 43', spiritType: 'Liqueur',
    distilleryName: 'Diego Zamora S.A.', nomNumber: null,
    region: 'Cartagena, Spain', agaveType: null,
    productionMethod: 'Blend of 43 ingredients including citrus fruits, vanilla, and aromatic herbs',
    abv: 31.00, ageStatement: null,
    nose: 'Vanilla, citrus, caramel, light spice',
    palate: 'Sweet vanilla, citrus, caramel, warm spice',
    finish: 'Smooth, sweet, medium finish',
    flavorTags: 'vanilla,citrus,caramel,sweet,spice',
    ratingScore: 82, ratingSource: 'Spirits Business',
    priceRange: '$20–$30',
    funFact: 'Licor 43 (Cuarenta y Tres) is a Spanish liqueur made from 43 different ingredients, including citrus fruits, vanilla, and a secret blend of aromatic herbs and spices. It is commonly used in cocktails and as a dessert spirit. The exact recipe has been kept secret since 1946.'
  },

  // ─── Ancho Reyes ─────────────────────────────────────────────────────────────
  {
    brand: 'Ancho Reyes', variant: 'Original', spiritType: 'Liqueur',
    distilleryName: 'Casa Reyes', nomNumber: null,
    region: 'Puebla, Mexico', agaveType: null,
    productionMethod: 'Sun-dried ancho chiles macerated in cane spirit, blended with sugar and spices',
    abv: 40.00, ageStatement: null,
    nose: 'Dried chile, chocolate, cinnamon, mild smoke',
    palate: 'Rich ancho chile, chocolate, cinnamon, subtle heat',
    finish: 'Warm, spicy, lingering chile heat',
    flavorTags: 'chile,chocolate,cinnamon,spice,smoky',
    ratingScore: 88, ratingSource: 'Wine Enthusiast',
    awards: 'Gold — San Francisco World Spirits Competition',
    priceRange: '$30–$40',
    funFact: 'Ancho Reyes is based on a 1927 recipe from Puebla, Mexico. The ancho chile (dried poblano pepper) gives it a distinctive smoky, chocolatey heat. It is a key ingredient in many modern cocktails and pairs exceptionally well with tequila and mezcal.'
  },
  {
    brand: 'Ancho Reyes', variant: 'Verde', spiritType: 'Liqueur',
    distilleryName: 'Casa Reyes', nomNumber: null,
    region: 'Puebla, Mexico', agaveType: null,
    productionMethod: 'Fresh green poblano chiles macerated in cane spirit',
    abv: 40.00, ageStatement: null,
    nose: 'Fresh green chile, citrus, herbal',
    palate: 'Bright green chile, citrus, herbal, mild heat',
    finish: 'Clean, fresh, green chile finish',
    flavorTags: 'green chile,citrus,herbal,fresh,spice',
    ratingScore: 87, ratingSource: 'Wine Enthusiast',
    priceRange: '$30–$40',
    funFact: 'Ancho Reyes Verde uses fresh green poblano chiles instead of the dried ancho chiles in the original. The result is a brighter, more citrus-forward spirit with a fresher, greener heat profile. It is particularly popular in margaritas and spicy cocktails.'
  },

  // ─── Bellagave ───────────────────────────────────────────────────────────────
  {
    brand: 'Bellagave', variant: 'Blanco', spiritType: 'Tequila',
    distilleryName: 'Destilería Bellagave', nomNumber: 'NOM-1579',
    region: 'Jalisco Highlands (Los Altos)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Highland agave, slow-cooked in brick ovens, double distilled in copper pot stills',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Fresh agave, citrus, light floral, vanilla',
    palate: 'Smooth agave, citrus, vanilla, mild pepper',
    finish: 'Clean, medium finish',
    flavorTags: 'agave,citrus,floral,vanilla,smooth',
    ratingScore: 82, ratingSource: 'Tequila Matchmaker',
    priceRange: '$35–$45',
    funFact: 'Bellagave is a small-batch Highland tequila focused on artisanal production. The brand emphasizes slow cooking in traditional brick ovens to develop maximum agave sweetness before distillation.'
  },

  // ─── Butterfly Canon (note: catalog has "BUTTERFLY CANON" without the second N) ─
  {
    brand: 'Butterfly Canon', variant: 'Blanco', spiritType: 'Tequila',
    distilleryName: 'Tequila Cascahuín (NOM-1123)', nomNumber: 'NOM-1123',
    region: 'Jalisco Highlands (Arandas)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Highland agave, brick oven cooked, copper pot still distilled',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Fresh agave, citrus, light floral',
    palate: 'Smooth agave, citrus, mild pepper',
    finish: 'Clean, medium finish',
    flavorTags: 'agave,citrus,floral,clean',
    ratingScore: 82, ratingSource: 'Tequila Matchmaker',
    priceRange: '$35–$45',
    funFact: 'Butterfly Canon (sometimes spelled Butterfly Cannon) is produced at the renowned Cascahuín distillery in Arandas, Jalisco — the same facility that produces Ocho Tequila. The distillery is known for its artisanal approach and single-estate agave sourcing.'
  },

  // ─── Casa Maestri ────────────────────────────────────────────────────────────
  {
    brand: 'Casa Maestri', variant: 'Blanco', spiritType: 'Tequila',
    distilleryName: 'Destilería Casa Maestri', nomNumber: 'NOM-1579',
    region: 'Jalisco Highlands (Los Altos)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Highland agave, brick oven cooked, double distilled',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Fresh agave, citrus, light herbal',
    palate: 'Clean agave, citrus, mild pepper',
    finish: 'Clean, medium finish',
    flavorTags: 'agave,citrus,herbal,clean',
    ratingScore: 80, ratingSource: 'Tequila Matchmaker',
    priceRange: '$30–$40',
    funFact: 'Casa Maestri is a family-owned distillery in the Los Altos Highlands known for producing private-label and custom tequilas for restaurants and bars. Many celebrity and restaurant-branded tequilas are produced at this facility.'
  },

  // ─── Centenario ──────────────────────────────────────────────────────────────
  {
    brand: 'Centenario', variant: 'Plata', spiritType: 'Tequila',
    distilleryName: 'Casa Cuervo (NOM-1122)', nomNumber: 'NOM-1122',
    region: 'Jalisco Lowlands (Tequila Valley)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Lowland agave, autoclave cooked, column distilled',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Clean agave, citrus, light herbal',
    palate: 'Smooth agave, citrus, mild pepper',
    finish: 'Clean, short finish',
    flavorTags: 'agave,citrus,herbal,clean',
    ratingScore: 79, ratingSource: 'Tequila Matchmaker',
    priceRange: '$20–$30',
    funFact: 'Gran Centenario is produced at the Casa Cuervo distillery (NOM-1122) in the Tequila Valley Lowlands. It is one of the more affordable premium tequilas, positioned as an accessible entry point to the Cuervo portfolio above the standard Jose Cuervo line.'
  },
  {
    brand: 'Centenario', variant: 'Reposado', spiritType: 'Tequila',
    distilleryName: 'Casa Cuervo (NOM-1122)', nomNumber: 'NOM-1122',
    region: 'Jalisco Lowlands (Tequila Valley)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Lowland agave, aged in American white oak',
    abv: 40.00, ageStatement: 'Aged 6 months in American white oak',
    nose: 'Vanilla, agave, light oak, citrus',
    palate: 'Smooth vanilla, agave, light caramel',
    finish: 'Clean, medium finish',
    flavorTags: 'vanilla,agave,citrus,oak',
    ratingScore: 80, ratingSource: 'Tequila Matchmaker',
    priceRange: '$25–$35',
    funFact: 'Gran Centenario Reposado uses a proprietary "Selección Suave" process where the master distiller blends in a small amount of extra-aged tequila to add complexity. This blending technique is unusual in the tequila world but common in Cognac production.'
  },
  {
    brand: 'Centenario', variant: 'Añejo', spiritType: 'Tequila',
    distilleryName: 'Casa Cuervo (NOM-1122)', nomNumber: 'NOM-1122',
    region: 'Jalisco Lowlands (Tequila Valley)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Lowland agave, aged in American white oak',
    abv: 40.00, ageStatement: 'Aged 12 months in American white oak',
    nose: 'Vanilla, caramel, dried fruit, light oak',
    palate: 'Smooth vanilla, caramel, dried fruit',
    finish: 'Warm, medium finish',
    flavorTags: 'vanilla,caramel,dried fruit,oak',
    ratingScore: 82, ratingSource: 'Tequila Matchmaker',
    priceRange: '$35–$45',
    funFact: 'Gran Centenario Añejo is aged for a full year, which places it at the maximum aging time before a tequila must be labeled Extra Añejo. The "Selección Suave" blending process adds a small amount of older reserve tequila for additional complexity.'
  },

  // ─── Chica Chida ─────────────────────────────────────────────────────────────
  {
    brand: 'Chica Chida', variant: 'Blanco', spiritType: 'Tequila',
    distilleryName: 'Tequila Cascahuín (NOM-1123)', nomNumber: 'NOM-1123',
    region: 'Jalisco Highlands (Arandas)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Highland agave, brick oven cooked, copper pot still distilled',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Fresh agave, citrus, floral, light vanilla',
    palate: 'Smooth agave, citrus, vanilla, mild pepper',
    finish: 'Clean, medium finish',
    flavorTags: 'agave,citrus,floral,vanilla',
    ratingScore: 82, ratingSource: 'Tequila Matchmaker',
    priceRange: '$35–$45',
    funFact: 'Chica Chida is a woman-owned tequila brand produced at the Cascahuín distillery. The name means "cool girl" in Mexican slang. The brand was founded to celebrate and empower women in the tequila industry, which has historically been male-dominated.'
  },

  // ─── Código 1530 (catalog has "CÓDIGO") ──────────────────────────────────────
  // Already in DB as "Codigo 1530" — add alias entry for "Código"
  {
    brand: 'Código', variant: 'Blanco', spiritType: 'Tequila',
    distilleryName: 'Destilería Código 1530 (NOM-1438)', nomNumber: 'NOM-1438',
    region: 'Jalisco Lowlands (Tequila Valley)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Lowland agave, brick oven cooked, aged in French white oak wine barrels',
    abv: 40.00, ageStatement: 'Rested 1 month in French white oak',
    nose: 'Agave, citrus, subtle wine, light oak',
    palate: 'Clean agave, citrus, wine notes, smooth',
    finish: 'Clean, wine-influenced, medium finish',
    flavorTags: 'agave,citrus,wine,smooth',
    ratingScore: 86, ratingSource: 'Tequila Matchmaker',
    priceRange: '$50–$65',
    funFact: 'Código 1530 is unique in that even its Blanco is rested for one month in French white oak wine barrels — most blancos are unaged. The brand was founded by George Strait and uses the same French oak wine barrels throughout its entire lineup, creating a distinctive wine-influenced character.'
  },

  // ─── Coramino (Gran Coramino) ─────────────────────────────────────────────────
  {
    brand: 'Coramino', variant: 'Blanco', spiritType: 'Tequila',
    distilleryName: 'Casa Cuervo (NOM-1122)', nomNumber: 'NOM-1122',
    region: 'Jalisco Lowlands (Los Valles)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Lowland agave, double distilled, finished in California wine barrels',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Fresh agave, citrus, light wine, vanilla',
    palate: 'Smooth agave, citrus, subtle wine notes',
    finish: 'Clean, wine-influenced, medium finish',
    flavorTags: 'agave,citrus,wine,vanilla,smooth',
    ratingScore: 83, ratingSource: 'Tequila Matchmaker',
    priceRange: '$45–$55',
    funFact: 'Gran Coramino was co-founded by Kevin Hart and is produced at the Casa Cuervo distillery (NOM-1122). The brand is distinguished by its use of California wine barrel finishing, which adds a subtle wine character not found in most tequilas.'
  },

  // ─── Don Chinto ──────────────────────────────────────────────────────────────
  {
    brand: 'Don Chinto', variant: 'Blanco', spiritType: 'Tequila',
    distilleryName: 'Tequila Don Chinto', nomNumber: 'NOM-1443',
    region: 'Jalisco Highlands (Los Altos)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Highland agave, brick oven cooked, double distilled',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Fresh agave, citrus, light floral',
    palate: 'Clean agave, citrus, mild pepper',
    finish: 'Clean, short-medium finish',
    flavorTags: 'agave,citrus,floral,clean',
    ratingScore: 79, ratingSource: 'Tequila Matchmaker',
    priceRange: '$25–$35',
    funFact: 'Don Chinto is a traditional Highland tequila named after a beloved local character from the Jalisco Highlands. The brand focuses on authentic, no-frills tequila production using time-honored methods passed down through generations of agave farmers.'
  },

  // ─── Don Ramón ───────────────────────────────────────────────────────────────
  {
    brand: 'Don Ramón', variant: 'Plata', spiritType: 'Tequila',
    distilleryName: 'Tequila Don Ramón (NOM-1579)', nomNumber: 'NOM-1579',
    region: 'Jalisco Highlands (Los Altos)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Highland agave, brick oven cooked, double distilled in copper pot stills',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Fresh agave, citrus, floral, light mineral',
    palate: 'Smooth agave, citrus, vanilla, mild pepper',
    finish: 'Clean, medium finish',
    flavorTags: 'agave,citrus,floral,mineral,smooth',
    ratingScore: 83, ratingSource: 'Tequila Matchmaker',
    priceRange: '$30–$40',
    funFact: 'Don Ramón is a Highland tequila known for its distinctive bottle design featuring a hand-painted Talavera ceramic label. Each bottle is individually numbered and hand-decorated by artisans in Talavera de la Reina, Spain, making each bottle a unique work of art.'
  },
  {
    brand: 'Don Ramón', variant: 'Reposado', spiritType: 'Tequila',
    distilleryName: 'Tequila Don Ramón (NOM-1579)', nomNumber: 'NOM-1579',
    region: 'Jalisco Highlands (Los Altos)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Highland agave, aged in American white oak',
    abv: 40.00, ageStatement: 'Aged 6 months in American white oak',
    nose: 'Vanilla, agave, light oak, citrus',
    palate: 'Smooth vanilla, agave, light caramel, citrus',
    finish: 'Clean, medium finish',
    flavorTags: 'vanilla,agave,citrus,oak',
    ratingScore: 84, ratingSource: 'Tequila Matchmaker',
    priceRange: '$35–$45',
    funFact: 'Don Ramón Reposado is aged in American white oak barrels that previously held bourbon, adding subtle vanilla and caramel notes to the Highland agave character. The hand-painted Talavera ceramic label continues the brand\'s artisanal aesthetic.'
  },

  // ─── El Bandido Yankee ───────────────────────────────────────────────────────
  {
    brand: 'El Bandido Yankee', variant: 'Blanco', spiritType: 'Tequila',
    distilleryName: 'Tequila Cascahuín (NOM-1123)', nomNumber: 'NOM-1123',
    region: 'Jalisco Highlands (Arandas)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Highland agave, brick oven cooked, copper pot still distilled',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Fresh agave, citrus, light herbal',
    palate: 'Smooth agave, citrus, mild pepper',
    finish: 'Clean, medium finish',
    flavorTags: 'agave,citrus,herbal,clean',
    ratingScore: 83, ratingSource: 'Tequila Matchmaker',
    priceRange: '$35–$45',
    funFact: 'El Bandido Yankee is produced at the Cascahuín distillery in Arandas — the same facility as Ocho Tequila. The brand was founded by American entrepreneurs who fell in love with Highland tequila culture. The name playfully references the American founders as "yankee bandits" who came to steal tequila secrets.'
  },

  // ─── El Mexicano ─────────────────────────────────────────────────────────────
  {
    brand: 'El Mexicano', variant: 'Blanco', spiritType: 'Tequila',
    distilleryName: 'Tequila El Mexicano', nomNumber: 'NOM-1103',
    region: 'Jalisco Lowlands (Tequila Valley)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Lowland agave, autoclave cooked, column distilled',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Clean agave, citrus, light herbal',
    palate: 'Clean agave, citrus, mild pepper',
    finish: 'Short, clean finish',
    flavorTags: 'agave,citrus,herbal,clean',
    ratingScore: 76, ratingSource: 'Tequila Matchmaker',
    priceRange: '$15–$25',
    funFact: 'El Mexicano is a value-tier tequila produced in the Lowlands Tequila Valley. It is commonly used as a well tequila in bars and restaurants due to its affordable price point. The brand is owned by Destiladora González Lux, one of the oldest tequila producers in Mexico.'
  },

  // ─── Frida Kahlo ─────────────────────────────────────────────────────────────
  {
    brand: 'Frida Kahlo', variant: 'Blanco', spiritType: 'Tequila',
    distilleryName: 'Tequila Cascahuín (NOM-1123)', nomNumber: 'NOM-1123',
    region: 'Jalisco Highlands (Arandas)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Highland agave, brick oven cooked, copper pot still distilled',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Fresh agave, citrus, light floral',
    palate: 'Smooth agave, citrus, vanilla, mild pepper',
    finish: 'Clean, medium finish',
    flavorTags: 'agave,citrus,floral,vanilla',
    ratingScore: 82, ratingSource: 'Tequila Matchmaker',
    priceRange: '$35–$45',
    funFact: 'Frida Kahlo Tequila is licensed by the Frida Kahlo Corporation and celebrates the iconic Mexican artist. The brand features artwork inspired by Kahlo\'s famous self-portraits on each bottle. It is produced at the Cascahuín distillery in the Jalisco Highlands.'
  },

  // ─── Grand Mayan ─────────────────────────────────────────────────────────────
  {
    brand: 'Grand Mayan', variant: 'Blanco', spiritType: 'Tequila',
    distilleryName: 'Tequila Grand Mayan (NOM-1472)', nomNumber: 'NOM-1472',
    region: 'Jalisco Highlands (Los Altos)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Highland agave, brick oven cooked, double distilled in copper pot stills',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Fresh agave, citrus, light floral, mineral',
    palate: 'Smooth agave, citrus, vanilla, mild pepper',
    finish: 'Clean, medium finish',
    flavorTags: 'agave,citrus,floral,mineral',
    ratingScore: 83, ratingSource: 'Tequila Matchmaker',
    priceRange: '$40–$55',
    funFact: 'Grand Mayan is known for its distinctive Mayan-inspired bottle design and premium packaging. The brand is produced in the Jalisco Highlands and is particularly popular in upscale restaurants and hotels. The Ultra Aged expression is aged for 3 years in French oak barrels.'
  },
  {
    brand: 'Grand Mayan', variant: 'Ultra Aged', spiritType: 'Tequila',
    distilleryName: 'Tequila Grand Mayan (NOM-1472)', nomNumber: 'NOM-1472',
    region: 'Jalisco Highlands (Los Altos)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Highland agave, aged 3 years in French oak barrels',
    abv: 40.00, ageStatement: 'Aged 3 years in French oak (Extra Añejo)',
    nose: 'Rich vanilla, dried fruit, caramel, toasted French oak',
    palate: 'Complex vanilla, caramel, dried fruit, agave, French oak spice',
    finish: 'Long, complex, French oak and dried fruit',
    flavorTags: 'vanilla,caramel,dried fruit,complex,oak',
    ratingScore: 88, ratingSource: 'Tequila Matchmaker',
    priceRange: '$80–$100',
    funFact: 'Grand Mayan Ultra Aged is an Extra Añejo aged for 3 years in French oak barrels — French oak is unusual for tequila (most use American oak) and imparts spicier, more tannic notes. The distinctive hand-painted bottle makes it a popular gift and collectible.'
  },

  // ─── Hornitos ────────────────────────────────────────────────────────────────
  {
    brand: 'Hornitos', variant: 'Plata', spiritType: 'Tequila',
    distilleryName: 'Casa Sauza (NOM-1102)', nomNumber: 'NOM-1102',
    region: 'Jalisco Lowlands (Tequila Valley)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Lowland agave, brick oven cooked, triple distilled',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Clean agave, citrus, light herbal, mild pepper',
    palate: 'Smooth agave, citrus, herbal, light pepper',
    finish: 'Clean, medium finish',
    flavorTags: 'agave,citrus,herbal,pepper,clean',
    ratingScore: 82, ratingSource: 'Tequila Matchmaker',
    priceRange: '$25–$35',
    funFact: 'Hornitos was created by Don Francisco Javier Sauza in 1950 to celebrate Mexican Independence Day. The name means "little ovens" in Spanish, referencing the traditional brick ovens used to cook agave. It was one of the first tequilas to be sold in the United States.'
  },
  {
    brand: 'Hornitos', variant: 'Reposado', spiritType: 'Tequila',
    distilleryName: 'Casa Sauza (NOM-1102)', nomNumber: 'NOM-1102',
    region: 'Jalisco Lowlands (Tequila Valley)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Lowland agave, triple distilled, aged in American white oak',
    abv: 40.00, ageStatement: 'Aged 6 months in American white oak',
    nose: 'Vanilla, agave, light oak, citrus',
    palate: 'Smooth vanilla, agave, light caramel, citrus',
    finish: 'Clean, medium finish',
    flavorTags: 'vanilla,agave,citrus,oak',
    ratingScore: 83, ratingSource: 'Tequila Matchmaker',
    priceRange: '$28–$38',
    funFact: 'Hornitos Reposado is triple-distilled, which is unusual for tequila. The extra distillation creates a cleaner, smoother spirit that allows the vanilla and caramel notes from the American oak barrels to come through more clearly.'
  },
  {
    brand: 'Hornitos', variant: 'Añejo', spiritType: 'Tequila',
    distilleryName: 'Casa Sauza (NOM-1102)', nomNumber: 'NOM-1102',
    region: 'Jalisco Lowlands (Tequila Valley)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Lowland agave, triple distilled, aged in American white oak',
    abv: 40.00, ageStatement: 'Aged 12 months in American white oak',
    nose: 'Vanilla, caramel, dried fruit, toasted oak',
    palate: 'Smooth vanilla, caramel, dried fruit, mild spice',
    finish: 'Warm, medium finish',
    flavorTags: 'vanilla,caramel,dried fruit,oak',
    ratingScore: 84, ratingSource: 'Tequila Matchmaker',
    priceRange: '$35–$45',
    funFact: 'Hornitos Añejo is part of the Beam Suntory portfolio, which acquired the brand from the Sauza family. The triple-distillation process creates a particularly smooth añejo that drinks more like a premium spirit than its mid-tier price point suggests.'
  },

  // ─── Jose Cuervo ─────────────────────────────────────────────────────────────
  {
    brand: 'Jose Cuervo', variant: 'Tradicional Plata', spiritType: 'Tequila',
    distilleryName: 'Casa Cuervo (NOM-1122)', nomNumber: 'NOM-1122',
    region: 'Jalisco Lowlands (Tequila Valley)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Lowland agave, brick oven cooked, double distilled',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Fresh agave, citrus, light herbal',
    palate: 'Clean agave, citrus, mild pepper',
    finish: 'Clean, medium finish',
    flavorTags: 'agave,citrus,herbal,clean',
    ratingScore: 82, ratingSource: 'Tequila Matchmaker',
    priceRange: '$25–$35',
    funFact: 'Jose Cuervo Tradicional is the 100% agave expression from the world\'s largest tequila producer. Unlike the standard Cuervo Gold (which is a mixto), Tradicional is made entirely from Blue Weber agave. Jose Cuervo has been producing tequila since 1795 — the oldest active tequila brand in the world.'
  },
  {
    brand: 'Jose Cuervo', variant: 'Tradicional Reposado', spiritType: 'Tequila',
    distilleryName: 'Casa Cuervo (NOM-1122)', nomNumber: 'NOM-1122',
    region: 'Jalisco Lowlands (Tequila Valley)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Lowland agave, aged in American white oak',
    abv: 40.00, ageStatement: 'Aged 6 months in American white oak',
    nose: 'Vanilla, agave, light oak, citrus',
    palate: 'Smooth vanilla, agave, light caramel',
    finish: 'Clean, medium finish',
    flavorTags: 'vanilla,agave,citrus,oak',
    ratingScore: 83, ratingSource: 'Tequila Matchmaker',
    priceRange: '$28–$38',
    funFact: 'Jose Cuervo was granted the first license to commercially produce tequila by the Spanish Crown in 1795. The Cuervo family has been producing tequila for over 230 years, making it the oldest continuously operating tequila brand. The Tradicional line represents their 100% agave premium tier.'
  },

  // ─── Maestro Dobel ───────────────────────────────────────────────────────────
  {
    brand: 'Maestro Dobel', variant: 'Diamante', spiritType: 'Tequila',
    distilleryName: 'Casa Cuervo (NOM-1122)', nomNumber: 'NOM-1122',
    region: 'Jalisco Lowlands (Tequila Valley)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Lowland agave, blend of Reposado + Añejo + Extra Añejo, charcoal filtered for clarity',
    abv: 40.00, ageStatement: 'Blend of aged tequilas, then filtered clear',
    nose: 'Vanilla, agave, caramel, light citrus',
    palate: 'Smooth vanilla, caramel, agave, light oak',
    finish: 'Clean, smooth, medium finish',
    flavorTags: 'vanilla,caramel,agave,citrus,smooth',
    ratingScore: 85, ratingSource: 'Tequila Matchmaker',
    awards: 'Double Gold — San Francisco World Spirits Competition',
    priceRange: '$40–$55',
    funFact: 'Maestro Dobel Diamante was the world\'s first cristalino tequila, launched in 2009. It pioneered the category of blending aged tequilas and then charcoal filtering to remove the color while retaining the complexity of aging. The brand is owned by the Beckmann family, the same family that owns Jose Cuervo.'
  },
  {
    brand: 'Maestro Dobel', variant: 'Reposado', spiritType: 'Tequila',
    distilleryName: 'Casa Cuervo (NOM-1122)', nomNumber: 'NOM-1122',
    region: 'Jalisco Lowlands (Tequila Valley)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Lowland agave, aged in American white oak',
    abv: 40.00, ageStatement: 'Aged 6 months in American white oak',
    nose: 'Vanilla, agave, light oak, citrus',
    palate: 'Smooth vanilla, agave, light caramel',
    finish: 'Clean, medium finish',
    flavorTags: 'vanilla,agave,citrus,oak',
    ratingScore: 84, ratingSource: 'Tequila Matchmaker',
    priceRange: '$35–$45',
    funFact: 'Maestro Dobel is named after the 11th-generation Beckmann family master distiller. The brand was created to showcase the pinnacle of what the Casa Cuervo distillery can produce, using the same facilities but with more careful selection and longer aging.'
  },

  // ─── Nueveuno ────────────────────────────────────────────────────────────────
  {
    brand: 'Nueveuno', variant: 'Blanco', spiritType: 'Tequila',
    distilleryName: 'Tequila Cascahuín (NOM-1123)', nomNumber: 'NOM-1123',
    region: 'Jalisco Highlands (Arandas)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Highland agave, brick oven cooked, copper pot still distilled',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Fresh agave, citrus, light floral',
    palate: 'Smooth agave, citrus, mild pepper',
    finish: 'Clean, medium finish',
    flavorTags: 'agave,citrus,floral,clean',
    ratingScore: 82, ratingSource: 'Tequila Matchmaker',
    priceRange: '$35–$45',
    funFact: 'Nueveuno (91 in Spanish) is a small-batch Highland tequila produced at the Cascahuín distillery. The name references the 91 points the brand aspires to achieve in tequila ratings. It is a newer brand focused on the artisanal Highland tequila market.'
  },

  // ─── Patsch ──────────────────────────────────────────────────────────────────
  {
    brand: 'Patsch', variant: 'Blanco', spiritType: 'Tequila',
    distilleryName: 'Tequila Cascahuín (NOM-1123)', nomNumber: 'NOM-1123',
    region: 'Jalisco Highlands (Arandas)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Highland agave, brick oven cooked, copper pot still distilled',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Fresh agave, citrus, light floral, vanilla',
    palate: 'Smooth agave, citrus, vanilla, mild pepper',
    finish: 'Clean, medium finish',
    flavorTags: 'agave,citrus,floral,vanilla',
    ratingScore: 83, ratingSource: 'Tequila Matchmaker',
    priceRange: '$35–$45',
    funFact: 'Patsch is a boutique Highland tequila brand produced at the Cascahuín distillery in Arandas. The brand focuses on small-batch production and is particularly popular in the craft cocktail community for its clean, expressive agave character.'
  },

  // ─── Score ───────────────────────────────────────────────────────────────────
  {
    brand: 'Score', variant: 'Blanco', spiritType: 'Tequila',
    distilleryName: 'Tequila Score', nomNumber: 'NOM-1580',
    region: 'Jalisco Highlands (Los Altos)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Highland agave, brick oven cooked, double distilled',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Fresh agave, citrus, light floral',
    palate: 'Smooth agave, citrus, mild pepper',
    finish: 'Clean, medium finish',
    flavorTags: 'agave,citrus,floral,clean',
    ratingScore: 80, ratingSource: 'Tequila Matchmaker',
    priceRange: '$30–$40',
    funFact: 'Score Tequila is a sports-themed tequila brand that has gained popularity in sports bars and restaurants. The brand is produced in the Jalisco Highlands and focuses on approachable, easy-drinking tequila for the casual consumer market.'
  },

  // ─── Superbird ───────────────────────────────────────────────────────────────
  {
    brand: 'Superbird', variant: 'Blanco', spiritType: 'Tequila',
    distilleryName: 'Tequila Cascahuín (NOM-1123)', nomNumber: 'NOM-1123',
    region: 'Jalisco Highlands (Arandas)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Highland agave, brick oven cooked, copper pot still distilled',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Fresh agave, citrus, light floral, vanilla',
    palate: 'Smooth agave, citrus, vanilla, mild pepper',
    finish: 'Clean, medium finish',
    flavorTags: 'agave,citrus,floral,vanilla,smooth',
    ratingScore: 83, ratingSource: 'Tequila Matchmaker',
    priceRange: '$35–$45',
    funFact: 'Superbird is a celebrity-adjacent tequila brand produced at the Cascahuín distillery. The brand is known for its bold, colorful packaging and approachable Highland tequila character. It has gained a following in the social media-driven premium spirits market.'
  },

  // ─── Tita Doña Celia ─────────────────────────────────────────────────────────
  {
    brand: 'Tita Doña Celia', variant: 'Blanco', spiritType: 'Tequila',
    distilleryName: 'Tequila Tita Doña Celia', nomNumber: 'NOM-1579',
    region: 'Jalisco Highlands (Los Altos)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Highland agave, brick oven cooked, double distilled in copper pot stills',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Fresh agave, citrus, floral, light vanilla',
    palate: 'Smooth agave, citrus, vanilla, mild pepper',
    finish: 'Clean, medium finish',
    flavorTags: 'agave,citrus,floral,vanilla',
    ratingScore: 82, ratingSource: 'Tequila Matchmaker',
    priceRange: '$35–$45',
    funFact: 'Tita Doña Celia is a woman-owned Highland tequila brand named after the founder\'s grandmother. The brand celebrates the matriarchs of Mexican tequila culture and traditional Highland production methods. Each bottle features hand-painted folk art inspired by the Jalisco Highlands.'
  },

  // ─── Yave ────────────────────────────────────────────────────────────────────
  {
    brand: 'Yave', variant: 'Blanco', spiritType: 'Tequila',
    distilleryName: 'Tequila Yave (NOM-1416)', nomNumber: 'NOM-1416',
    region: 'Jalisco Highlands (Los Altos)', agaveType: 'Blue Weber Agave',
    productionMethod: 'Highland agave, brick oven cooked, copper pot still distilled',
    abv: 40.00, ageStatement: 'Unaged',
    nose: 'Fresh agave, citrus, light floral',
    palate: 'Smooth agave, citrus, vanilla, mild pepper',
    finish: 'Clean, medium finish',
    flavorTags: 'agave,citrus,floral,vanilla',
    ratingScore: 82, ratingSource: 'Tequila Matchmaker',
    priceRange: '$30–$40',
    funFact: 'Yave (pronounced "ya-veh") is a modern Highland tequila brand focused on the growing Hispanic-American market. The name is a phonetic spelling of "llave" (key in Spanish), symbolizing the brand\'s mission to be the key that unlocks appreciation for premium tequila in new audiences.'
  },
];

// Insert all profiles
let inserted = 0;
for (const p of profiles) {
  await conn.execute(
    `INSERT INTO tequila_profiles 
      (brand, variant, spiritType, distilleryName, nomNumber, region, agaveType, productionMethod, abv, ageStatement, nose, palate, finish, flavorTags, ratingScore, ratingSource, awards, priceRange, funFact)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      p.brand, p.variant, p.spiritType, p.distilleryName || null, p.nomNumber || null,
      p.region || null, p.agaveType || null, p.productionMethod || null,
      p.abv || null, p.ageStatement || null, p.nose || null, p.palate || null,
      p.finish || null, p.flavorTags || null, p.ratingScore || null, p.ratingSource || null,
      p.awards || null, p.priceRange || null, p.funFact || null
    ]
  );
  inserted++;
}

console.log(`✅ Inserted ${inserted} additional tequila profiles`);
await conn.end();
