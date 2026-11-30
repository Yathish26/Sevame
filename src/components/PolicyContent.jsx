import { Fragment, useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { POLICY_DEFAULTS } from '../data/policyDefaults.js'
import { useApp } from '../context/app-context.js'
import { PolicyCard } from './PolicySections.jsx'

/* ---------------- Loading the saved text ---------------- */

// Saved policies per type, shared by every page (and refreshed by the admin editor on save).
const cache = new Map() // type -> { content: string | null, updatedAt }
const listeners = new Set()

export function setCachedPolicy(type, policy) {
  cache.set(type, { content: policy?.content || null, updatedAt: policy?.updatedAt || null })
  listeners.forEach((fn) => fn())
}

// Returns { text, status, updatedAt }: the admin's saved text, or the built-in default
// while nothing is saved / the server can't be reached. status: 'loading' | 'ready'.
export function usePolicy(type) {
  const [, rerender] = useState(0)

  useEffect(() => {
    const onChange = () => rerender((n) => n + 1)
    listeners.add(onChange)
    if (!cache.has(type)) {
      api(`/policies/${type}`)
        .then((data) => setCachedPolicy(type, data.policy))
        .catch(() => setCachedPolicy(type, null)) // fall back to the default text
    }
    return () => listeners.delete(onChange)
  }, [type])

  const entry = cache.get(type)
  if (!entry) return { text: '', status: 'loading', updatedAt: null }
  return { text: entry.content || POLICY_DEFAULTS[type], status: 'ready', updatedAt: entry.updatedAt, custom: !!entry.content }
}

/* ---------------- Lightweight Markdown ---------------- */

const SAFE_URL = /^(https?:\/\/|mailto:|tel:|\/|#)/i
const INLINE = /\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|\[([^\]]+)\]\(([^)\s]+)\)/g

// **bold**, *italic* and [text](url). React escapes everything else, so admin text can't inject HTML.
function inline(text, keyPrefix) {
  const out = []
  let last = 0
  let i = 0
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const key = `${keyPrefix}-${i++}`
    if (m[1] !== undefined) out.push(<strong key={key}>{m[1]}</strong>)
    else if (m[2] !== undefined) out.push(<em key={key}>{m[2]}</em>)
    else if (SAFE_URL.test(m[4])) {
      const external = /^https?:/i.test(m[4])
      out.push(
        <a key={key} href={m[4]} className="text-[#0F5257] font-semibold hover:underline" {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>
          {m[3]}
        </a>,
      )
    } else out.push(m[0])
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

function withBreaks(lines, keyPrefix) {
  return lines.map((line, i) => (
    <Fragment key={i}>
      {i > 0 && <br />}
      {inline(line, `${keyPrefix}-${i}`)}
    </Fragment>
  ))
}

// Splits the text into sections at each "#"/"##" heading; each section becomes a card.
export function parsePolicy(markdown) {
  const sections = []
  let current = { title: '', blocks: [] }
  let para = []
  let list = null

  const flushPara = () => {
    if (para.length) current.blocks.push({ kind: 'p', lines: para })
    para = []
  }
  const flushList = () => {
    if (list) current.blocks.push(list)
    list = null
  }
  const flush = () => {
    flushPara()
    flushList()
  }

  for (const raw of String(markdown || '').replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trimEnd()
    const trimmed = line.trim()
    let m

    if (!trimmed) {
      flush()
    } else if ((m = trimmed.match(/^#{1,2}\s+(.*)$/))) {
      flush()
      if (current.title || current.blocks.length) sections.push(current)
      current = { title: m[1], blocks: [] }
    } else if ((m = trimmed.match(/^#{3,6}\s+(.*)$/))) {
      flush()
      current.blocks.push({ kind: 'h3', text: m[1] })
    } else if ((m = trimmed.match(/^[-*•]\s+(.*)$/))) {
      flushPara()
      if (!list || list.kind !== 'ul') {
        flushList()
        list = { kind: 'ul', items: [] }
      }
      list.items.push(m[1])
    } else if ((m = trimmed.match(/^\d+[.)]\s+(.*)$/))) {
      flushPara()
      if (!list || list.kind !== 'ol') {
        flushList()
        list = { kind: 'ol', items: [] }
      }
      list.items.push(m[1])
    } else {
      flushList()
      para.push(trimmed)
    }
  }
  flush()
  if (current.title || current.blocks.length) sections.push(current)
  return sections
}

function Blocks({ blocks, id }) {
  return blocks.map((b, i) => {
    const key = `${id}-${i}`
    if (b.kind === 'h3') return <h3 key={key} className="text-sm font-extrabold text-slate-900 pt-1">{inline(b.text, key)}</h3>
    if (b.kind === 'ul' || b.kind === 'ol') {
      const List = b.kind
      return (
        <List key={key} className={`${b.kind === 'ul' ? 'list-disc' : 'list-decimal'} pl-5 space-y-1`}>
          {b.items.map((item, j) => (
            <li key={j}>{inline(item, `${key}-${j}`)}</li>
          ))}
        </List>
      )
    }
    return <p key={key}>{withBreaks(b.lines, key)}</p>
  })
}

const TINTS = [
  'to-teal-50/30 hover:border-teal-300/60',
  'to-amber-50/30 hover:border-amber-300/60',
  'to-emerald-50/30 hover:border-emerald-300/60',
  'to-orange-50/30 hover:border-orange-300/60',
]

function slug(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)
}

// Fills {{placeholders}} from the site settings (Admin → Panel).
export function fillPlaceholders(text, site) {
  return String(text || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) => (site && site[key] != null ? String(site[key]) : match))
}

// Renders a policy as section cards, matching the look of the rest of the legal pages.
export function PolicyDocument({ text, idPrefix = 'policy', tintOffset = 0 }) {
  const { site } = useApp()
  const sections = parsePolicy(fillPlaceholders(text, site))

  return sections.map((s, i) => {
    const id = s.title ? `${idPrefix}-${slug(s.title)}` : `${idPrefix}-${i}`
    if (!s.title) {
      return (
        <div key={id} className="space-y-2.5 px-1">
          <Blocks blocks={s.blocks} id={id} />
        </div>
      )
    }
    return (
      <PolicyCard key={id} id={id} tint={TINTS[(i + tintOffset) % TINTS.length]} title={s.title}>
        <Blocks blocks={s.blocks} id={id} />
      </PolicyCard>
    )
  })
}

// Placeholder cards while the saved text loads.
export function PolicySkeleton({ count = 2 }) {
  return Array.from({ length: count }, (_, i) => (
    <div key={i} className="h-40 rounded-2xl bg-slate-100/80 border border-slate-200/80 animate-pulse" aria-hidden="true" />
  ))
}
