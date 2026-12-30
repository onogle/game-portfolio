                                             

                                    
                                                     
                                                                 
export const sharedPracticeKey = 'ignitePracticeLedgerV2'
export const legacyPracticeKeys = { card: 'ignitePracticeCardV1', full: 'ignitePracticeFullV1' }

function parseRecord(value         )                       {
  if (!value || typeof value !== 'object') return
  const v = value                     
  if (typeof v.attempts !== 'number' || !Number.isSafeInteger(v.attempts) || v.attempts < 1 || v.attempts > 100000000) return
  if (typeof v.last !== 'number' || typeof v.best !== 'number' || !Number.isFinite(v.last) || !Number.isFinite(v.best) || v.best < 0 || v.best > v.last || v.last > 47) return
  const updatedAt = typeof v.updatedAt === 'number' && Number.isFinite(v.updatedAt) && v.updatedAt >= 0 ? v.updatedAt : 0
  // Keep V1 legacy unlock behavior, without re-scoring or changing any current difficulty.
  return { attempts: v.attempts, last: v.last, best: v.best, unlocked: typeof v.unlocked === 'boolean' ? v.unlocked : v.best <= 1.6, updatedAt }
}
export function parseLedger(value         )                 {
  if (!value || typeof value !== 'object') return {}
  const v = value                  
  return { card: parseRecord(v.card), full: parseRecord(v.full) }
}
export function legacyLedger(card         , full         )                 { return { card: parseRecord(card), full: parseRecord(full) } }

function mergeRecord(a           , b           )                       {
  if (!a) return b
  if (!b) return a
  // Each side owns its own counter; choose the more complete snapshot, not a sum.
  const recent = a.attempts > b.attempts || (a.attempts === b.attempts && a.updatedAt >= b.updatedAt) ? a : b
  return { ...recent, best: Math.min(a.best , b.best ), unlocked: !!a.unlocked || !!b.unlocked }
}
export function mergeLedgers(a                , b                )                 {
  return { card: mergeRecord(a.card, b.card), full: mergeRecord(a.full, b.full) }
}
export function aggregate(ledger                )                {
  const a = ledger.card, b = ledger.full
  if (!a && !b) return { attempts: 0, last: null, best: null }
  const latest = !a ? b  : !b ? a : a.updatedAt >= b.updatedAt ? a : b
  return { attempts: (a?.attempts ?? 0) + (b?.attempts ?? 0), last: latest.last, best: Math.min(a?.best ?? Infinity, b?.best ?? Infinity), unlocked: !!a?.unlocked || !!b?.unlocked }
}
export function recordAttempt(ledger                , origin        , stats               , updatedAt = Date.now())                 {
  if (stats.last === null) return ledger
  const prior = ledger[origin]
  const next = parseRecord({ attempts: (prior?.attempts ?? 0) + 1, last: stats.last, best: Math.min(prior?.best ?? Infinity, stats.last), unlocked: !!prior?.unlocked || !!stats.unlocked, updatedAt })
  return mergeLedgers(ledger, { [origin]: next })
}
// Documented navigation path query. Compact ASCII only; no account ID or private data.
export function practiceQuery(ledger                ) {
  const rows = [ledger.card, ledger.full].map(v => v ? [v.attempts, v.last, v.best, v.unlocked ? 1 : 0, v.updatedAt].join('_') : '-')
  return rows.join('~')
}
export function parsePracticeQuery(value         )                 {
  if (typeof value !== 'string' || value.length > 160 || !/^[0-9._~-]+$/.test(value)) return {}
  const rows = value.split('~')
  if (rows.length !== 2) return {}
  const decode = (x        ) => {
    if (x === '-') return
    const fields = x.split('_')
    if (fields.length !== 5 || fields.some(v => !/^\d+(\.\d+)?$/.test(v)) || !['0','1'].includes(fields[3])) return
    return parseRecord({ attempts: +fields[0], last: +fields[1], best: +fields[2], unlocked: fields[3] === '1', updatedAt: +fields[4] })
  }
  const card = decode(rows[0]), full = decode(rows[1])
  if ((rows[0] !== '-' && !card) || (rows[1] !== '-' && !full)) return {}
  return { card, full }
}
