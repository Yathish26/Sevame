import { useEffect, useState } from 'react'

// Column count for the current width: 1 on phones, 2 from md (768px), 3 from lg (1024px),
// matching the Tailwind breakpoints the old grid used.
function useColumnCount() {
  const get = () => (typeof window === 'undefined' ? 1 : window.matchMedia('(min-width: 1024px)').matches ? 3 : window.matchMedia('(min-width: 768px)').matches ? 2 : 1)
  const [count, setCount] = useState(get)

  useEffect(() => {
    const queries = [window.matchMedia('(min-width: 768px)'), window.matchMedia('(min-width: 1024px)')]
    const update = () => setCount(get())
    queries.forEach((q) => q.addEventListener('change', update))
    return () => queries.forEach((q) => q.removeEventListener('change', update))
  }, [])

  return count
}

// Pinterest-style layout: each card keeps its natural height (no stretching to the
// tallest card in a row). Items are dealt left-to-right across the columns, so the
// newest ones still read first along the top row.
function Masonry({ items, getKey, renderItem }) {
  const count = useColumnCount()
  const columns = Array.from({ length: count }, () => [])
  items.forEach((item, i) => columns[i % count].push(item))

  return (
    <div className="flex items-start gap-5">
      {columns.map((col, c) => (
        <div key={c} className="flex-1 min-w-0 flex flex-col gap-5">
          {col.map((item) => (
            <div key={getKey(item)}>{renderItem(item)}</div>
          ))}
        </div>
      ))}
    </div>
  )
}

export default Masonry
