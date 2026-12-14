import Image from 'next/image'
import { Gift } from 'lucide-react'
import { cn } from '@/lib/utils'
import { pageLook } from '@/shared/look'
import type { SystemTemplate } from '@/shared/types'

const illustrated = new Set(['woman', 'man', 'boy', 'girl', 'wedding', 'party', 'jubilee', 'gender'])

function TemplateArt({ id }: { id: string }) {
  return illustrated.has(id)
    ? <Image unoptimized src={`/occasions/${id}.webp`} alt="" width={362} height={362} className="min-h-0 flex-1 w-full object-contain" />
    : <Gift className="size-10 text-primary" aria-hidden />
}

function look(template: SystemTemplate) {
  return pageLook({ ...template.look, colorScheme: template.colorScheme, showGiftAvailability: false }).className
}

// Иллюстрация обозначает повод. Цвета, шрифт, фон и текст берём из самого шаблона.
export function TemplatePreview({ template, className }: { template: SystemTemplate; className?: string }) {
  const cover = template.blocks.find(block => block.type === 'cover')
  const number = cover?.view === 'number' ? String(cover.data.number ?? '') : ''
  return (
    <div className={cn('w-full overflow-hidden rounded-control-lg', className)} aria-hidden>
      <div className={cn(look(template), 'flex h-full flex-col items-center justify-center gap-2 bg-background p-4 text-foreground')}>
        <TemplateArt id={template.id} />
        {number && <span className="text-title font-extrabold leading-none text-primary">{number}</span>}
        <span className="heading line-clamp-2 text-center text-body-sm font-bold leading-tight [overflow-wrap:anywhere]">
          {template.sampleTitle}
        </span>
      </div>
    </div>
  )
}

export function TemplatePhonePreview({ template, title, age }: { template: SystemTemplate; title?: string; age?: number }) {
  const cover = template.blocks.find(block => block.type === 'cover')
  return (
    <div
      className={cn(look(template), 'w-[150px] shrink-0 overflow-hidden rounded-card border-4 border-border bg-background p-2 text-foreground')}
      aria-hidden
    >
      <div className="flex h-20 justify-center"><TemplateArt id={template.id} /></div>
      {cover?.view === 'number' && <div className="text-center text-title font-bold text-primary">{String(age ?? cover.data.number ?? '')}</div>}
      <div className="heading line-clamp-2 py-2 text-center text-label font-extrabold text-primary">
        {title || template.sampleTitle}
      </div>
      <div className="flex flex-col gap-1">
        {template.blocks.filter(block => block.type !== 'cover').map(block => (
          <span
            key={block.id || `${block.row}-${block.col}`}
            className="truncate rounded-xs bg-card px-2 py-1 text-micro text-card-foreground"
          >
            {block.title || block.caption || blockLabel(block.type)}
          </span>
        ))}
      </div>
    </div>
  )
}

const BLOCK_LABELS: Record<string, string> = {
  cover: 'Обложка',
  text: 'Текст',
  quote: 'Цитата',
  media: 'Фото',
  video: 'Видео',
  list: 'Список',
  location: 'Место',
  color_scheme: 'Дресс-код',
  contact: 'Контакты',
  wishlist: 'Вишлист',
  rsvp: 'Ответ гостя',
  poll: 'Голосование',
  playlist: 'Плейлист',
  guestbook: 'Поздравления',
  timing: 'Таймер',
  date: 'Дата',
  divider: 'Разделитель',
}

export function blockLabel(type: string): string {
  return BLOCK_LABELS[type] ?? type
}
