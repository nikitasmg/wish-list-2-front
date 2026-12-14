'use client'

import { Children, useState, type ReactNode } from 'react'
import styles from '../occasions.module.css'

export function TemplatesGallery({ groups, children }: { groups: string[]; children: ReactNode }) {
  const [selected, setSelected] = useState('Все')
  const visible = Children.toArray(children).filter((_, index) => selected === 'Все' || selected === groups[index])

  return (
    <>
      <div role="group" aria-label="Выберите повод" className={styles.filters}>
        {['Все', ...new Set(groups)].map(group => (
          <button
            key={group}
            type="button"
            aria-pressed={selected === group}
            onClick={() => setSelected(group)}
          >
            {group}
          </button>
        ))}
      </div>
      <span className="sr-only" role="status">Найдено вариантов — {visible.length}</span>
      <div className={styles.grid}>{visible}</div>
    </>
  )
}
