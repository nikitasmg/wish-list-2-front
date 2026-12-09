import { CardCover } from '@/components/card-cover'
import { Block } from '@/shared/types'
import { ImageIcon } from 'lucide-react'

/** «16:9» → «16 / 9» для CSS aspect-ratio. Мусор — пропорция по умолчанию. */
export function aspectRatio(value: unknown, fallback: string): string {
  const match = typeof value === 'string' ? /^(\d+):(\d+)$/.exec(value) : null
  return match ? `${match[1]} / ${match[2]}` : fallback
}

export function MediaBlockView({ block }: { block: Block }) {
  const images = (Array.isArray(block.data.images) ? block.data.images : []) as string[]
  const captions = (Array.isArray(block.data.captions) ? block.data.captions : []) as string[]
  const visible = block.view === 'row' ? images.slice(0, 3) : images.slice(0, 1)
  const slots = visible.length ? visible : ['']
  // Высоту фото задаёт ручка на холсте; без неё одно фото — 16:9, ряд — 4:5.
  const ratio = aspectRatio(block.data.aspect, block.view === 'row' ? '4 / 5' : '16 / 9')
  return <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${slots.length}, minmax(0, 1fr))` }}>
    {slots.map((url, i) => <figure key={i} className="min-w-0">
      <div data-media-frame className="relative grid place-items-center overflow-hidden rounded-block bg-muted text-muted-foreground" style={{ aspectRatio: ratio }}>
        {url
          ? <CardCover cover={url} title={captions[i] ?? ''} className="absolute inset-0 h-full w-full rounded-none" />
          : <ImageIcon size={28} strokeWidth={1.4} aria-hidden />}
      </div>
      {captions[i] && <figcaption className="mt-2 text-body-sm text-muted-foreground">{captions[i]}</figcaption>}
    </figure>)}
  </div>
}
