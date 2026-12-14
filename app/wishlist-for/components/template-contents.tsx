'use client'

import { ChevronDown } from 'lucide-react'
import { useApiGetSystemTemplates } from '@/api/system-template'
import { ColorSchemeBlockView } from '@/app/s/[shortId]/components/blocks/color-scheme-block-view'
import { ListBlockView } from '@/app/s/[shortId]/components/blocks/list-block-view'
import { blockLabel } from '@/app/wishlist/create/components/template-preview'
import { pollOptions } from '@/shared/editor-model'
import { withName } from '@/shared/template-name'
import type { Block } from '@/shared/types'
import styles from '../occasions.module.css'

// Не запрашиваем участников, ответы и бронирования. В каталоге нет реального события.
function BlockExample({ block }: { block: Block }) {
  const { data } = block
  switch (block.type) {
    case 'list': return <ListBlockView block={block} />
    case 'color_scheme': return <ColorSchemeBlockView block={block} />
    case 'quote': return <p>«{String(data.text)}»</p>
    case 'location': return <p>{[data.name, data.address, data.note].filter(Boolean).join(' · ')}</p>
    case 'poll': return <p>{pollOptions(data).map(option => option.text).join(' / ')}</p>
    case 'contact': return <p>Укажите, кому написать или позвонить по вопросам праздника.</p>
    case 'video': return <p>Здесь появится ваше видео с приглашением.</p>
    case 'media': return <p>Загрузите любимые кадры из семейного альбома.</p>
    case 'playlist': return <p>Друзья смогут предложить песни и проголосовать за любимые треки.</p>
    case 'guestbook': return <p>Здесь соберутся поздравления от близких.</p>
    case 'rsvp': return <p>Гости смогут ответить на приглашение без регистрации.</p>
    default: return null
  }
}

export function TemplateContents({ id }: { id: string }) {
  const { data, isLoading, refetch } = useApiGetSystemTemplates()
  const template = data?.data.templates.find(item => item.id === id)
  const blocks = template ? withName(template).blocks.filter(block =>
    !block.hidden && block.type !== 'cover' && block.type !== 'wishlist'
  ) : []

  return (
    <details className={styles.contents}>
      <summary>Что ещё есть в шаблоне <ChevronDown size={22} aria-hidden /></summary>
      {isLoading ? <p role="status">Загружаем разделы…</p> : !template ? (
        <p>Сейчас не удалось загрузить разделы. <button type="button" onClick={() => refetch()}>Повторить</button></p>
      ) : (
        <div className={styles.blocks}>
          {blocks.map(block => (
            <div key={block.id || `${block.row}-${block.col}`}>
              <h3>{block.title || block.caption || blockLabel(block.type)}</h3>
              <BlockExample block={block} />
            </div>
          ))}
        </div>
      )}
    </details>
  )
}
