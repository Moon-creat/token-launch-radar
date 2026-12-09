// The token radar's model, version radar-2: one snapshot of the protocol universe in, one ranked
// board out. Every figure on the board is computed from the snapshot's own fields; no protocol name
// is ever special-cased, and the same code scores every row.
//
// Coverage. The board ranks every protocol the snapshot records with no token (no market cap, no
// CoinGecko id, no symbol) that passes the field guide's own test for a launch candidate, the test
// the snapshot's watchlist is built with: not an exchange (category CEX), not a product whose value
// is an asset that already trades (categories Bridge, Canonical Bridge, Liquid Staking, Liquid
// Restaking and Restaked BTC, whose TVL is custody of other protocols' assets), not a versioned
// pool of another protocol (a name ending in a version marker), not a wrapped, staked or staking
// product (a whole word wrapped, staked or staking in the name) and not an exchange's own product
// (a name beginning with Binance, Coinbase, Bybit, Kraken, Bitget, OKX, Bitfinex or Gemini). That
// test is why WBTC, USDT0 and the canonical chain bridges are not on this board: each is a wrapped
// or bridged form of an asset that already trades, not a protocol waiting to issue a first token.
// Every watchlist slug passes the test by construction and is always on the board: the watchlist
// is the floor, never the ceiling. Protocols whose token already trades are never ranked; they are
// the calibration peers below, and the dashboard sets them apart as the live set, at the market's
// own values.
//
// Implied value. A pre-token protocol is worth what a comparable protocol that already trades is
// worth, adjusted for this protocol's own momentum, seasoning and reach:
//
//   peers        = the snapshot's protocols that record a token with a market cap and a TVL:  the
//                  market's own evidence for what a unit of TVL is worth once a token trades.
//   multiple     = the median market-cap / TVL of the peers in the protocol's own category, when
//                  that category holds at least MIN_PEERS peers; otherwise the median over all
//                  peers. Clamped to [MULTIPLE_FLOOR, MULTIPLE_CAP] so one thin category cannot
//                  dominate the board.
//   base         = tvl_usd x multiple
//   growth       = clamp(change_7d, -60, 150), dampened to g / (1 + |g| / 75) so one hot week
//                  cannot dominate; growthMult = 1 + 0.9 x dampened / 100.
//   readiness    = 0.55 + 0.65 x (1 - exp(-age_days / 620)): a protocol that has run longer with
//                  no token is both more proven and closer to the launch this radar prices. An
//                  unknown age reads as the snapshot's own median known age.
//   reach        = 1 + 0.025 x min(chains - 1, 12): every extra chain is distribution a launch
//                  can be dropped onto.
//   implied      = max(1, round(base x growthMult x readiness x reach))
//
// The board's rows carry every factor, so a reader can recompute any row from the snapshot alone.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  min_peers: number;
  multiple_floor: number;
  multiple_cap: number;
  growth_floor: number;
  growth_cap: number;
  growth_damp: number;
  growth_weight: number;
  readiness_base: number;
  readiness_range: number;
  readiness_tau_days: number;
  reach_per_chain: number;
  reach_max_extra: number;
}

export const MODEL: ModelConstants = {
  min_peers: 4,
  multiple_floor: 0.03,
  multiple_cap: 1.5,
  growth_floor: -60,
  growth_cap: 150,
  growth_damp: 75,
  growth_weight: 0.9,
  readiness_base: 0.55,
  readiness_range: 0.65,
  readiness_tau_days: 620,
  reach_per_chain: 0.025,
  reach_max_extra: 12,
};

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'radar-2';

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row, with the model's whole working. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  watchlist: boolean;
  age_days: number | null;
  implied_value_usd: number;
  model: {
    category_multiple: number;
    peer_count: number;
    growth_pct: number;
    growth_multiplier: number;
    readiness_multiplier: number;
    reach_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's view of one row: the same fields the page renders, farm plan included. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  watchlist: boolean;
  age_days: number | null;
  implied_value_usd: number;
  category_multiple: number;
  peer_count: number;
  growth_multiplier: number;
  readiness_multiplier: number;
  reach_multiplier: number;
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** One category's calibration: the multiple the model reads off its live peers. */
export interface CategoryCal {
  category: string;
  peers: number;
  multiple: number;
  own: boolean;
}

/** Everything the dashboard needs: the board, the live set, the calibration and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  global_multiple: number;
  peer_total: number;
  median_age_days: number;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  categories: CategoryCal[];
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The median of a non-empty list. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** A protocol that records a trading token with a market value: a calibration peer. */
function isPeer(p: SnapshotProtocol): boolean {
  return p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0;
}

/** The peer calibration the whole board reads: one multiple per category, and the global median. */
export interface Calibration {
  global_multiple: number;
  peer_total: number;
  byCategory: Map<string, { peers: number; multiple: number; own: boolean }>;
  categories: CategoryCal[];
}

export function calibrate(snapshot: Snapshot, model: ModelConstants = MODEL): Calibration {
  const peers = snapshot.protocols.filter(isPeer);
  const globalRaw = peers.length > 0 ? median(peers.map((p) => p.mcap_usd! / p.tvl_usd)) : 0.2;
  const global_multiple = round4(clamp(globalRaw, model.multiple_floor, model.multiple_cap));
  const groups = new Map<string, number[]>();
  for (const p of peers) {
    const key = p.category ?? '(none)';
    const list = groups.get(key) ?? [];
    list.push(p.mcap_usd! / p.tvl_usd);
    groups.set(key, list);
  }
  const byCategory = new Map<string, { peers: number; multiple: number; own: boolean }>();
  const categories: CategoryCal[] = [];
  for (const [category, ratios] of groups) {
    const own = ratios.length >= model.min_peers;
    const multiple = own ? round4(clamp(median(ratios), model.multiple_floor, model.multiple_cap)) : global_multiple;
    byCategory.set(category, { peers: ratios.length, multiple, own });
    categories.push({ category, peers: ratios.length, multiple, own });
  }
  categories.sort((a, b) => b.peers - a.peers || (a.category < b.category ? -1 : 1));
  return { global_multiple, peer_total: peers.length, byCategory, categories };
}

/** The snapshot's median known age in days: the age an unlisted protocol is read at. */
export function medianAge(snapshot: Snapshot): number {
  const ages = snapshot.protocols
    .map((p) => ageDays(snapshot.as_of, p.listed_at))
    .filter((a): a is number => a !== null)
    .sort((a, b) => a - b);
  if (ages.length === 0) return 365;
  return ages[Math.floor(ages.length / 2)]!;
}

/** The four factors and the implied value one protocol gets under `model` and `cal`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  cal: Calibration,
  medianAgeDays: number,
  model: ModelConstants = MODEL,
): { implied: number; multiple: number; peerCount: number; growthPct: number; growthMult: number; readinessMult: number; reachMult: number; age: number | null } {
  const cat = cal.byCategory.get(protocol.category ?? '(none)');
  const multiple = cat?.multiple ?? cal.global_multiple;
  const peerCount = cat?.peers ?? 0;
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = clamp(rawGrowth, model.growth_floor, model.growth_cap);
  const dampened = growthPct / (1 + Math.abs(growthPct) / model.growth_damp);
  const growthMult = 1 + (model.growth_weight * dampened) / 100;
  const ageForModel = age ?? medianAgeDays;
  const readinessMult = model.readiness_base + model.readiness_range * (1 - Math.exp(-Math.max(ageForModel, 0) / model.readiness_tau_days));
  const reachMult = 1 + model.reach_per_chain * Math.min(Math.max(protocol.chains.length - 1, 0), model.reach_max_extra);
  const base = protocol.tvl_usd * multiple;
  const implied = Math.max(1, Math.round(base * growthMult * readinessMult * reachMult));
  return { implied, multiple, peerCount, growthPct, growthMult, readinessMult, reachMult, age };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** A whole word that marks a wrapped or staked product of a token that already trades. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;

/** Categories whose TVL is custody of an asset that already trades, per the field guide's test. */
const CUSTODY_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/** The exchanges the field guide names: a protocol whose name begins with one is that exchange's own product. */
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;

/** Whether a protocol is one the board may rank: it passes the field guide's launch-candidate test. */
export function isRankable(p: SnapshotProtocol): boolean {
  return (
    isPreToken(p) &&
    !CUSTODY_CATEGORIES.has(p.category ?? '') &&
    !VERSIONED.test(p.name) &&
    !WRAPPED_WORD.test(p.name) &&
    !EXCHANGE_PREFIX.test(p.name)
  );
}

/** The protocols the board ranks, strongest first, with ranks 1..n. Every watchlist slug is ranked. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const cal = calibrate(snapshot, model);
  const medAge = medianAge(snapshot);
  const watch = new Set(snapshot.watchlist);
  const chosen = snapshot.protocols.filter((p) => isRankable(p) || watch.has(p.slug));
  const scored = chosen.map((p) => ({ p, ...impliedValue(p, snapshot.as_of, cal, medAge, model) }));
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token' as const,
    watchlist: watch.has(s.p.slug),
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      category_multiple: s.multiple,
      peer_count: s.peerCount,
      growth_pct: round4(s.growthPct),
      growth_multiplier: round4(s.growthMult),
      readiness_multiplier: round4(s.readinessMult),
      reach_multiplier: round4(s.reachMult),
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
  }));
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** The second chain a protocol names, when it has one. */
function secondChainOf(p: SnapshotProtocol): string | null {
  return p.chains.length > 1 ? p.chains[1]! : null;
}

/** A rough gas reading for a chain, from the chain's own fee market. */
function gasFor(chain: string): { tier: string; usd: string } {
  if (chain === 'Ethereum') return { tier: 'Ethereum mainnet fees', usd: '$6 to $12' };
  if (chain === 'Solana') return { tier: 'Solana fees', usd: 'under $0.25' };
  if (chain === 'Bitcoin') return { tier: 'Bitcoin fees', usd: '$1 to $3' };
  return { tier: `${chain} fees`, usd: '$0.30 to $2' };
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 1_000_000_000) return 200;
  if (p.tvl_usd >= 250_000_000) return 120;
  if (p.tvl_usd >= 50_000_000) return 80;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 45;
  if (age < 180) return 60;
  if (age < 365) return 45;
  if (age < 730) return 35;
  return 30;
}

/** The category family's two core actions and its weekly cadence action, in words a farmer can follow. */
function playbook(p: SnapshotProtocol, capital: number, chain: string, chain2: string | null): { first: string; second: string; weekly: string } {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  const where2 = chain2 ?? chain;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral') || c.includes('uncollateralized')) {
    return {
      first: `Supply $${capital} of USDC as collateral to ${name} on ${chain} and leave the position open.`,
      second: `Borrow about $${Math.round(capital * 0.4)} of USDC against that collateral on ${name}, then supply the borrowed funds back once, so both sides of the market carry your activity.`,
      weekly: `Repay a small slice of the borrow and borrow it again, and check the collateral ratio stays above 1.6.`,
    };
  }
  if (c.includes('dex') || c.includes('liquidity')) {
    return {
      first: `Swap about $${Math.round(capital / 2)} of USDC for the paired asset in ${name}'s main pool on ${chain}, so the wallet holds both sides.`,
      second: `Provide the $${capital} pair as liquidity in that pool on ${name} and keep the LP position open.`,
      weekly: `Make one ordinary swap of $10 to $25 through ${name} and leave the LP position untouched.`,
    };
  }
  if (c.includes('bridge')) {
    return {
      first: `Bridge $${capital} of USDC from ${chain} to ${where2} through ${name}.`,
      second: `Use the bridged funds in one app on ${where2} (a deposit or a swap), then bridge a small amount back so the route is used in both directions.`,
      weekly: `Bridge $10 to $25 across ${name} once, alternating the direction each week.`,
    };
  }
  if (c.includes('staking') || c.includes('restak') || c.includes('anchor btc') || c.includes('decentralized btc')) {
    return {
      first: `Stake $${capital} of the chain's staking asset through ${name} on ${chain} and keep the receipt token in the wallet.`,
      second: `Put the receipt token to work in one place ${name} supports (a vault or a lending market) instead of leaving it idle.`,
      weekly: `Claim any staking rewards and restake them, and add a small top-up stake of $10 if fees allow.`,
    };
  }
  if (c.includes('derivative') || c.includes('perpetual') || c.includes('prediction')) {
    return {
      first: `Deposit $${capital} of USDC as margin on ${name} and open one small position with a stop set.`,
      second: `Trade to about $${capital * 4} of total volume in small orders on ${name}, then close the position flat.`,
      weekly: `Open and close one small position, keeping the margin deposit in place.`,
    };
  }
  if (c.includes('curator') || c.includes('allocator') || c.includes('yield') || c.includes('farm') || c.includes('basis')) {
    return {
      first: `Deposit $${capital} of USDC into one of ${name}'s vaults on ${chain} and keep the vault shares in the wallet.`,
      second: `Split a second $${Math.round(capital / 2)} into a different vault or strategy on ${name}, so the wallet is active in more than one of its books.`,
      weekly: `Claim any vault rewards and redeposit them into the same vault.`,
    };
  }
  if (c.includes('rwa') || c.includes('indexes') || c.includes('index')) {
    return {
      first: `Mint or buy $${capital} of ${name}'s asset on ${chain} through its own app and hold it in the wallet.`,
      second: `Provide a small amount of liquidity for that asset, or lend it in the market ${name} names, if it lists one.`,
      weekly: `Check the asset's page on ${name} and make one small additional buy of $10 to $25.`,
    };
  }
  if (c.includes('chain')) {
    return {
      first: `Bridge $${capital} of USDC onto ${name}'s chain and make five ordinary transactions there (transfers, swaps, one contract call).`,
      second: `Use two different apps on the chain in the same week, so the wallet reads as a user of the chain and not of one app.`,
      weekly: `Make three to five ordinary transactions on the chain, spread across the week.`,
    };
  }
  if (c.includes('stable') || c.includes('cedefi')) {
    return {
      first: `Mint or deposit $${capital} of the stable asset through ${name} on ${chain} and hold it.`,
      second: `Use the stable asset in one pool or lending market that ${name} lists, rather than leaving it idle.`,
      weekly: `Make one small mint, deposit or transfer of $10 to $25 through ${name}.`,
    };
  }
  if (c.includes('insurance')) {
    return {
      first: `Buy $${capital} of cover from ${name} on ${chain} for a position you actually hold and keep the policy to term.`,
      second: `Stake a small amount into ${name}'s capital pool if it offers one, so the wallet is on both sides of the market.`,
      weekly: `Check the policy and the pool page once, and renew or extend cover before it lapses.`,
    };
  }
  return {
    first: `Deposit $${capital} of USDC into ${name} on ${chain} through its own app and keep the position open.`,
    second: `Make one second kind of transaction on ${name} (a swap, a vote or a claim) so the wallet is not a single-action wallet.`,
    weekly: `Make one qualifying action, such as a deposit, a swap or a vote, on ${name}.`,
  };
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time. The plan is derived
 * from the protocol's own record (category, chains, TVL, age), never from a hand-written list of
 * names, and it is the same plan board.json carries and the dashboard shows.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const chain2 = secondChainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = gasFor(chain);
  const play = playbook(p, capital, chain, chain2);
  const steps: FarmStep[] = [
    {
      text: `Set up a fresh wallet for ${p.name} alone, keep its seed phrase offline, and fund it with the position money plus gas on ${chain}.`,
      cost: `${gas.usd} of gas for the first transactions (${gas.tier})`,
      time: '10 minutes',
    },
    { text: play.first, cost: `$${capital} of capital, plus ${gas.usd} of gas`, time: '15 minutes to set up' },
    { text: play.second, cost: `about ${gas.usd} of gas on top of the capital already in`, time: '15 minutes' },
    { text: `${play.weekly} Repeat this every week while the position is open.`, cost: 'about $2 of gas a week on a layer 2, more on mainnet', time: '10 minutes a week' },
    {
      text: `Hold the position for at least ${hold} days, so the activity appears in more than one weekly snapshot of the protocol.`,
      cost: `the $${capital} stays in the position for the whole hold`,
      time: `${hold} days`,
    },
  ];
  if (chain2 !== null && p.chains.length >= 3) {
    steps.push({
      text: `Repeat the core action on ${p.chains[2]} as well: ${p.name} records activity on ${p.chains.length} chains, and a wallet present on more than one reads as a real user of the protocol rather than of one chain.`,
      cost: `${gasFor(p.chains[2]!).usd} of gas on ${p.chains[2]}`,
      time: '20 minutes',
    });
  } else if (chain2 !== null) {
    steps.push({
      text: `Repeat the core action on ${chain2} as well, where ${p.name} also records activity, so the farm is not riding on a single chain.`,
      cost: `${gasFor(chain2).usd} of gas on ${chain2}`,
      time: '20 minutes',
    });
  } else {
    steps.push({
      text: `Add a second, smaller position of $${Math.round(capital / 2)} in a different market or pool of ${p.name} on ${chain}, so the wallet's activity is not a single deposit.`,
      cost: `$${Math.round(capital / 2)} more capital, plus ${gas.usd} of gas`,
      time: '15 minutes',
    });
  }
  steps.push({
    text: `Before withdrawing anything, open ${p.name}'s own points or rewards page and claim only from the link the protocol itself publishes; never pay a fee to claim an allocation.`,
    cost: 'no fee to check, and never pay to claim',
    time: '10 minutes',
  });
  steps.push({
    text: `Keep a farm log for ${p.name}: the wallet address, the dates, the amounts and the transaction hashes, so the position can be repeated, proven or unwound without guesswork.`,
    cost: 'nothing but the log',
    time: '5 minutes',
  });
  return steps;
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's form for data.js: the same row, farm plan included. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    listed_at: row.listed_at,
    watchlist: row.watchlist,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    category_multiple: row.model.category_multiple,
    peer_count: row.model.peer_count,
    growth_multiplier: row.model.growth_multiplier,
    readiness_multiplier: row.model.readiness_multiplier,
    reach_multiplier: row.model.reach_multiplier,
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const cal = calibrate(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !r.watchlist).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    global_multiple: cal.global_multiple,
    peer_total: cal.peer_total,
    median_age_days: medianAge(snapshot),
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    categories: cal.categories,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
