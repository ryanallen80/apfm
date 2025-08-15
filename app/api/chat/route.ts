import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getClient } from '@/lib/db'
import { buildSQL, type Parsed } from '@/lib/sqlBuilder'

export const runtime = 'nodejs'

const METRO_MAP: Record<string,string> = {
  'st louis': 'St. Louis, MO', 'st. louis': 'St. Louis, MO', 'stl': 'St. Louis, MO',
  'indy': 'Indianapolis, IN', 'indianapolis': 'Indianapolis, IN',
  'columbus': 'Columbus, OH', 'milwaukee': 'Milwaukee, WI',
  'chicago': 'Chicago, IL', 'detroit': 'Detroit, MI',
  'minneapolis': 'Minneapolis, MN', 'twin cities': 'Minneapolis, MN',
  'kansas city': 'Kansas City, MO', 'kc': 'Kansas City, MO',
  'boston': 'Boston, MA', 'new york': 'New York, NY', 'nyc': 'New York, NY',
  'philadelphia': 'Philadelphia, PA', 'philly': 'Philadelphia, PA', 'pittsburgh': 'Pittsburgh, PA',
  'miami': 'Miami, FL', 'tampa': 'Tampa, FL', 'orlando': 'Orlando, FL',
  'atlanta': 'Atlanta, GA', 'charlotte': 'Charlotte, NC',
  'dallas': 'Dallas, TX', 'austin': 'Austin, TX', 'houston': 'Houston, TX', 'san antonio': 'San Antonio, TX',
  'phoenix': 'Phoenix, AZ', 'denver': 'Denver, CO', 'seattle': 'Seattle, WA',
  'san francisco': 'San Francisco, CA', 'sf': 'San Francisco, CA', 'san diego': 'San Diego, CA',
  'los angeles': 'Los Angeles, CA', 'la': 'Los Angeles, CA', 'las vegas': 'Las Vegas, NV'
};

function detectPriceBand(q: string): string | undefined {
  if (/affordable|under\s*\$?\s*6k|<\s*\$?\s*6k|under\s*6000/i.test(q)) return '<$6k';
  if (/6k\s*[-–]\s*8k|\$6k\s*[-–]\s*\$8k|mid[\s-]?tier/i.test(q)) return '$6k–$8k';
  if (/>\s*\$?\s*8k|over\s*\$?\s*8k|premium|high[-\s]?end/i.test(q)) return '>$8k';
  return undefined;
}

function detectMetros(q: string): string[] | undefined {
  const found: string[] = [];
  const lower = q.toLowerCase();
  Object.keys(METRO_MAP).forEach(key => {
    if (lower.includes(key)) found.push(METRO_MAP[key]);
  });
  return found.length ? Array.from(new Set(found)) : undefined;
}

function parse(userQuery: string): Parsed {
  const q = userQuery.toLowerCase()

  const intent: Parsed['intent'] =
    /\btrend|over time|timeline|history|monthly|mo[-\s]?m/i.test(q) ? 'timeseries' :
    /\b(top|best|rank|highest|fastest|strongest)\b/i.test(q) ? 'ranking' :
    'filter'

  const parsed: Parsed = { intent, limit: 10 }

  if (/(^|\s)mc(\s|$)|memory care/i.test(q)) parsed.segment = 'Memory Care';
  if (/(^|\s)al(\s|$)|assisted/i.test(q)) parsed.segment = 'Assisted Living';
  if (/(^|\s)il(\s|$)|independent/i.test(q)) parsed.segment = 'Independent Living';

  parsed.priceBand = detectPriceBand(q) ?? parsed.priceBand;
  if (/\bmid[-\s]?west\b/i.test(q)) parsed.region = 'Midwest';
  if (/\bnorth[-\s]?east\b/i.test(q)) parsed.region = 'Northeast';
  if (/\bsouth\b/i.test(q)) parsed.region = 'South';
  if (/\bwest\b/i.test(q)) parsed.region = 'West';

  const metros = detectMetros(q);
  if (metros) parsed.metros = metros;

  return parsed
}

const BodySchema = z.object({ userQuery: z.string().min(1) })

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { userQuery } = BodySchema.parse(body)

    const filters = parse(userQuery)
    const { sql, params } = buildSQL(filters)

    const client = await getClient()
    const result = await client.query(sql, params)

    type Raw = {
      metro: string; state: string; segment: string; price_band: string; date_month: string;
      demand_index: number; yoy_demand: number; lead_volume: number; qualified_rate: number;
      conversion_rate: number; occupancy: number; months_of_supply: number;
    };

    const byKey = new Map<string, Raw[]>();
    for (const r of result.rows as Raw[]) {
      const key = `${r.metro}||${r.state}||${r.segment}||${r.price_band}`;
      const arr = byKey.get(key) || [];
      arr.push(r);
      byKey.set(key, arr);
    }

    const groups = Array.from(byKey.values()).map((rows) => {
      const first = rows[0];
      const avg = (fn: (r: Raw) => number) => rows.reduce((s, r) => s + fn(r), 0) / rows.length;
      return {
        metro: first.metro,
        state: first.state,
        segment: first.segment,
        price_band: first.price_band,
        demand_index: Math.round(avg(r => r.demand_index)),
        yoy_demand: avg(r => r.yoy_demand),
        lead_volume: Math.round(avg(r => r.lead_volume)),
        qualified_rate: avg(r => r.qualified_rate),
        conversion_rate: avg(r => r.conversion_rate),
        occupancy: avg(r => r.occupancy),
        months_of_supply: avg(r => r.months_of_supply),
        series: rows.map(r => ({ month: r.date_month, demand: r.demand_index }))
      };
    });

    let sorted = groups;
    if (filters.intent === 'ranking') {
      sorted = groups.sort((a, b) => b.demand_index - a.demand_index);
    }
    const limit = Math.min(Math.max(filters.limit ?? 10, 1), 50);
    const rowsOut = sorted.slice(0, limit);

    return NextResponse.json({ intent: filters.intent, filters, rows: rowsOut })
  } catch (e: any) {
    console.error(e)
    return NextResponse.json({ error: e.message || 'Server error' }, { status: 500 })
  }
}
