export type Parsed = {
  intent: 'ranking' | 'timeseries' | 'filter'
  segment?: string
  priceBand?: string
  metros?: string[]
  region?: string
  limit?: number
}

const REGION_STATES: Record<string, string[]> = {
  Midwest: ['IL','IN','IA','KS','MI','MN','MO','ND','NE','OH','SD','WI'],
  Northeast: ['CT','MA','ME','NH','NJ','NY','PA','RI','VT'],
  South: ['AL','AR','DC','DE','FL','GA','KY','LA','MD','MS','NC','OK','SC','TN','TX','VA','WV'],
  West: ['AK','AZ','CA','CO','HI','ID','MT','NM','NV','OR','UT','WA','WY']
}

export function buildSQL(p: Parsed) {
  const where: string[] = []
  const params: any[] = []

  if (p.segment) { where.push('segment = $' + (params.push(p.segment))) }
  if (p.priceBand) { where.push('price_band = $' + (params.push(p.priceBand))) }
  if (p.metros?.length) {
    const idx = p.metros.map((m) => '$' + (params.push(m))).join(',')
    where.push(`metro IN (${idx})`)
  }
  if (p.region) {
    const states = REGION_STATES[p.region] || []
    if (states.length) {
      const idx = states.map((s) => '$' + (params.push(s))).join(',')
      where.push(`state IN (${idx})`)
    }
  }

  const sql = `
    SELECT metro, state, segment, price_band, date_month,
           demand_index, yoy_demand, lead_volume, qualified_rate,
           conversion_rate, occupancy, months_of_supply
    FROM demand_signals
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY metro, segment, price_band, date_month ASC;
  `
  return { sql, params }
}
