// Simulated symbols only. No real market data and no investment advice.
const raw = [
  ['NOVA','Nova Chips','Technology',96.15,4.1,6100000,2.4,182,28.4,1.92,0.0,'Buy'],
  ['ACME','Acme Cloud','Technology',182.40,2.8,4200000,1.7,410,34.1,3.84,0.4,'Buy'],
  ['ORBT','Orbital Systems','Technology',74.62,1.9,2800000,1.3,96,41.7,0.88,0.0,'Neutral'],
  ['QBIT','Qubit Labs','Technology',41.28,-2.4,3900000,2.9,58,-18.2,-0.64,0.0,'Sell'],
  ['VLTX','Voltaic Energy','Energy',63.90,3.6,3300000,2.1,142,19.8,2.41,1.2,'Buy'],
  ['SOLR','Solar Grid','Energy',38.90,1.2,2100000,0.9,47,22.5,1.06,0.8,'Neutral'],
  ['PETR','Petra Resources','Energy',88.14,-0.8,1700000,0.7,265,11.3,5.92,3.1,'Neutral'],
  ['BANK','Bankline','Finance',54.20,-0.6,2100000,0.8,198,12.9,4.18,2.6,'Neutral'],
  ['PAYX','Pay Exchange','Finance',77.05,0.9,1500000,1.1,121,24.6,2.03,0.9,'Buy'],
  ['INSR','Insure Mutual','Finance',112.73,0.4,940000,0.6,88,14.2,6.35,2.2,'Neutral'],
  ['MEDI','MediCare Labs','Health',131.75,1.4,980000,1.0,176,26.8,3.12,0.7,'Buy'],
  ['GENO','Genome Works','Health',59.44,5.2,4600000,3.4,73,-24.6,-1.18,0.0,'Neutral'],
  ['PHRM','Pharma Prime','Health',143.20,-1.1,1200000,0.8,322,18.4,5.47,2.9,'Neutral'],
  ['SHOP','Shopfront','Consumer',67.31,2.2,2600000,1.5,104,21.9,1.74,0.5,'Buy'],
  ['FOOD','Food Basket','Consumer',45.86,0.3,810000,0.5,39,16.7,1.29,1.8,'Neutral'],
  ['AUTO','Auto Motion','Consumer',91.57,-1.8,1900000,1.2,154,9.8,7.02,1.4,'Sell'],
  ['CHIP','Chipset Semi','Technology',214.66,3.1,5200000,1.9,690,31.5,4.66,0.6,'Buy'],
  ['DATA','Data Harbor','Technology',118.09,0.7,1350000,0.9,207,29.3,2.58,0.0,'Neutral'],
  ['CYBR','Cyber Shield','Technology',83.42,2.6,2300000,1.6,118,38.9,1.04,0.0,'Buy'],
  ['WIND','Wind Current','Energy',52.18,1.6,1100000,1.0,64,20.4,1.47,1.1,'Neutral'],
  ['LOAN','Loan Bridge','Finance',36.74,-2.1,1750000,1.4,52,8.6,3.21,3.8,'Sell'],
  ['CARD','Card Network','Finance',268.35,1.1,1600000,0.8,540,27.2,6.84,0.7,'Buy'],
  ['CARE','Care Connect','Health',74.95,0.8,690000,0.7,81,23.1,2.16,0.9,'Neutral'],
  ['LABS','Lab Instruments','Health',167.28,2.0,720000,1.1,143,25.6,3.94,0.8,'Buy'],
  ['RETL','Retail Group','Consumer',58.63,-0.4,980000,0.6,71,15.8,2.02,2.4,'Neutral'],
  ['TRVL','Travel Desk','Consumer',44.19,3.9,3100000,2.6,49,17.5,0.96,0.0,'Neutral'],
  ['NETW','Network Mesh','Technology',99.84,-0.9,1450000,0.9,132,26.1,2.27,0.3,'Neutral'],
  ['ROBO','Robo Works','Technology',126.51,4.7,4400000,2.8,219,44.3,0.72,0.0,'Buy'],
  ['GRID','Grid Storage','Energy',71.36,2.9,2050000,1.8,97,23.7,1.58,0.6,'Buy'],
  ['OILX','Oil Exploration','Energy',29.84,-3.2,3600000,2.2,44,7.9,2.88,4.2,'Sell'],
  ['FUND','Fund Platform','Finance',88.92,1.7,1250000,1.0,156,20.8,2.74,1.3,'Buy'],
  ['HLTH','Health Cloud','Health',104.47,3.3,1850000,1.7,129,33.6,1.41,0.0,'Buy'],
  ['HOME','Home Goods','Consumer',39.52,0.6,640000,0.5,33,13.4,1.83,2.7,'Neutral'],
  ['EVGO','EV Charging','Consumer',24.67,-4.1,5800000,3.9,28,-31.4,-0.52,0.0,'Sell'],
  ['AERO','Aero Dynamics','Industrials',154.83,1.3,890000,0.8,171,19.1,4.92,1.6,'Neutral'],
  ['RAIL','Rail Freight','Industrials',112.16,0.2,760000,0.6,98,14.9,5.18,2.1,'Neutral'],
];

export const SYMBOLS = raw.map(([symbol,name,sector,price,changePercent,volume,relativeVolume,marketCapB,pe,eps,dividendYield,rating], i) => ({
  symbol, name, sector, price, changePercent, volume, relativeVolume,
  marketCapB, pe, eps, dividendYield, rating,
  weekChange: +(changePercent * 1.7 + ((i % 5) - 2)).toFixed(1),
  monthChange: +(changePercent * 3.1 + ((i % 7) - 3)).toFixed(1),
  yearChange: +(changePercent * 6.4 + ((i % 9) - 4) * 2).toFixed(1),
  rsi: 32 + ((i * 7) % 45),
  macd: +(((i % 9) - 4) * 0.18).toFixed(2),
  sma50Distance: +(((i % 11) - 5) * 0.9).toFixed(1),
  quoteDelayMinutes: 15,
}));

export const bySymbol = new Map(SYMBOLS.map((s) => [s.symbol, s]));

export function hashSymbol(symbol) {
  let h = 0;
  for (const ch of symbol) h = ((h << 5) - h + ch.charCodeAt(0)) | 0;
  return Math.abs(h);
}

// Deterministic snapshot bars so the detail document renders before activation.
export function snapshotBars(symbol, count = 48) {
  const base = bySymbol.get(symbol)?.price ?? 100;
  let seed = hashSymbol(symbol) || 1;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  let price = base * 0.965;
  const bars = [];
  for (let i = 0; i < count; i++) {
    const open = price;
    price = Math.max(1, price + (rand() - 0.46) * base * 0.006);
    bars.push({ time: i, open:+open.toFixed(2), close:+price.toFixed(2),
      high:+Math.max(open, price).toFixed(2), low:+Math.min(open, price).toFixed(2),
      volume: Math.round(20000 + rand() * 90000) });
  }
  // End the snapshot at the listed delayed price.
  bars[bars.length - 1].close = base;
  return bars;
}

export function detailSnapshot(symbol, destination = 'overview') {
  const row = bySymbol.get(symbol) ?? SYMBOLS[0];
  return {
    symbol: row.symbol, name: row.name, sector: row.sector, destination,
    price: row.price, changePercent: row.changePercent,
    sequence: 1042 + (hashSymbol(row.symbol) % 400),
    snapshotAt: new Date().toISOString(),
    quoteDelayMinutes: 15,
    bars: snapshotBars(row.symbol),
    simulated: true,
  };
}
