'use client'
import React, { useState } from 'react'
import { Send, Loader2, MapPin } from 'lucide-react'
import { motion } from 'framer-motion'

const EXAMPLES = [
  'Top 5 Midwest markets for affordable memory care',
  'Trend in St Louis for AL over time',
  'Where is IL demand growing fastest in the Northeast?',
  'Premium MC with tight supply and high demand',
  'Best Texas markets for assisted living mid-tier',
  'Show trend in Miami for memory care'
]

function number(n: number) { return new Intl.NumberFormat().format(n) }

function summarize(current: any) {
  if (!current?.rows?.length) return '';

  const { intent, filters } = current as any;
  const rows = current.rows as Array<any>;
  const seg = filters?.segment ? `${filters.segment}` : 'all segments';
  const price = filters?.priceBand ? ` at ${filters.priceBand}` : '';
  const region =
    filters?.metros?.length
      ? ` in ${filters.metros.join(', ')}`
      : filters?.region
      ? ` in the ${filters.region}`
      : '';

  if (intent === 'ranking' || intent === 'filter') {
    const top = rows.slice(0, 3);
    const names = top.map(r => r.metro);
    const yoyAvg = Math.round(
      (rows.reduce((s, r) => s + (r.yoy_demand ?? 0), 0) / rows.length) * 100
    );
    return `Top markets${region} for ${seg}${price}: ${names.join(', ')}. Avg YoY demand ~${yoyAvg}% across the selected set.`;
  }

  const first = rows[0];
  const series = (first?.series ?? []) as Array<{month:string; demand:number}>;
  if (series.length >= 2) {
    const start = series[0].demand;
    const end = series[series.length - 1].demand;
    const dir = end > start ? 'rising' : end < start ? 'softening' : 'stable';
    return `${first.metro} ${first.segment}${price}${region}: demand is ${dir} (from ${start} to ${end}).`;
  }
  return '';
}

export default function SeniorSiteIQ() {
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState<any[]>([])
  const [current, setCurrent] = useState<any | null>(null)

  async function runQuery(userQuery?: string) {
    const q = userQuery ?? query
    if (!q) return
    setBusy(true)
    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userQuery: q })
      })
      const data = await resp.json()
      setCurrent(data)
      setHistory(h => [{ id: Date.now(), user: q, ...data }, ...h])
    } finally {
      setBusy(false)
    }
  }

  const rows = current?.rows ?? []

  return (
    <div className="grid grid-cols-1 gap-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <img src="/apfm-logo.png" alt="APFM" className="h-8 w-auto" />
            <h1 className="text-2xl md:text-3xl font-semibold font-[var(--font-lora)]">
              SeniorSite <span className="text-apfmBrown">IQ</span>
            </h1>
            <span className="text-sm text-apfmBrown/70">by A Place for Mom</span>
          </div>
          <p className="text-apfmBrown mt-2 max-w-2xl">
            Conversational access to APFM demand intelligence — turn live signals into confident investment decisions.
          </p>
        </div>
      </div>

      {/* Query */}
      <div className="card p-4 md:p-6">
        <div className="flex flex-col md:flex-row gap-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask anything… e.g., Top 5 Midwest markets for affordable memory care"
            className="h-12 text-base rounded-xl border px-4 flex-1 bg-white/90"
          />
          <button disabled={!query || busy} onClick={() => runQuery()} className="h-12 px-5 btn-primary flex items-center gap-2">
            {busy ? <Loader2 className="h-4 w-4 animate-spin"/> : <Send className="h-4 w-4"/>}
            Ask
          </button>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          {EXAMPLES.map(ex => (
            <button key={ex} onClick={() => runQuery(ex)} className="px-3 py-1.5 text-sm rounded-full bg-apfmTeal/10 text-apfmBrown hover:bg-apfmTeal/20">
              {ex}
            </button>
          ))}
        </div>
      </div>

      {/* Explainability + Results */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-5 space-y-4">
          <h3 className="font-semibold text-apfmBrown">What I understood</h3>
          <div className="flex flex-wrap gap-2 text-sm">
            {current?.intent && <span className="px-2 py-1 rounded-lg border border-apfmTeal/30 text-apfmBrown/80">Intent: {current.intent}</span>}
            {current?.filters?.segment && <span className="px-2 py-1 rounded-lg border border-apfmTeal/30 text-apfmBrown/80">Segment: {current.filters.segment}</span>}
            {current?.filters?.priceBand && <span className="px-2 py-1 rounded-lg border border-apfmTeal/30 text-apfmBrown/80">Price: {current.filters.priceBand}</span>}
            {current?.filters?.region && <span className="px-2 py-1 rounded-lg border border-apfmTeal/30 text-apfmBrown/80">Region: {current.filters.region}</span>}
            {current?.filters?.metros?.map((m: string) => (
              <span key={m} className="px-2 py-1 rounded-lg border border-apfmTeal/30 text-apfmBrown/80 flex items-center gap-1"><MapPin className="h-3 w-3"/>{m}</span>
            ))}
          </div>
        </div>

        <div className="card p-5 lg:col-span-2">
          {/* Insight box */}
          <div className="rounded-2xl border border-apfmTeal/30 p-4 mb-4 bg-apfmTeal/10">
            <div className="text-sm text-apfmBrown leading-relaxed">
              {summarize(current) || 'Ask a question to see a quick narrative insight here.'}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-apfmTeal/20">
            <table className="w-full text-sm">
              <thead className="bg-apfmTeal/10 text-apfmBrown">
                <tr>
                  <th className="text-left p-3">Metro</th>
                  <th className="text-left p-3">Segment</th>
                  <th className="text-left p-3">Price Band</th>
                  <th className="text-right p-3">YoY Demand</th>
                  <th className="text-right p-3">Leads</th>
                  <th className="text-right p-3">Conv.</th>
                  <th className="text-right p-3">Occ.</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r: any) => (
                  <tr key={`${r.metro}-${r.segment}`} className="border-t border-apfmTeal/20">
                    <td className="p-3">{r.metro}</td>
                    <td className="p-3">{r.segment}</td>
                    <td className="p-3">{r.price_band}</td>
                    <td className="p-3 text-right">{Math.round(r.yoy_demand * 100)}%</td>
                    <td className="p-3 text-right">{number(r.lead_volume)}</td>
                    <td className="p-3 text-right">{Math.round(r.conversion_rate * 100)}%</td>
                    <td className="p-3 text-right">{Math.round(r.occupancy * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* History */}
      <div className="grid grid-cols-1 gap-4">
        <h3 className="font-semibold text-apfmBrown">Recent queries</h3>
        <div className="grid md:grid-cols-2 gap-4">
          {history.map(h => (
            <motion.div key={h.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
              <div className="card p-4 space-y-2">
                <div className="text-sm text-apfmBrown/70">{new Date(h.id).toLocaleString()}</div>
                <div className="font-medium text-apfmBrown">“{h.user}”</div>
                <div className="text-xs text-apfmBrown/70">Intent: {h.intent}</div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  )
}
