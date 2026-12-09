'use client'

import { Check, ChevronDown, ChevronUp, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { LEARNING_STEPS, LearningState, LearningStep } from '@/shared/constructor-learning'
import { IconButton } from './editor-header'

const STEPS: Record<LearningStep, { title: string; description: string }> = {
  text: { title: 'Изменить текст', description: 'Выберите блок на странице и измените его текст в настройках справа.' },
  block: { title: 'Добавить блок', description: 'Выберите в библиотеке то, что нужно гостям: например, место или программу праздника.' },
  preview: { title: 'Посмотреть результат', description: 'Откройте предпросмотр — так страницу увидят гости. Проверьте и вид на телефоне.' },
  share: { title: 'Поделиться страницей', description: 'Скопируйте ссылку и отправьте гостям. Для просмотра им не нужна регистрация.' },
}

type Props = {
  state: LearningState | null
  onVisibility: (visibility: LearningState['visibility']) => void
  onAction: (step: LearningStep) => void
  onGifts: () => void
}

export function LearningCard({ state, onVisibility, onAction, onGifts }: Props) {
  const [active, setActive] = useState<LearningStep | null>(null)
  if (!state || state.visibility === 'hidden') return null
  const count = state.completed.length
  const current = LEARNING_STEPS.find(step => !state.completed.includes(step))
  const explained = current ? active ?? current : undefined
  const open = state.visibility === 'open'

  return (
    <section aria-label="Обучение в конструкторе" className="shrink-0 border-b bg-card px-5 py-2.5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="constructor-learning-content"
          onClick={() => onVisibility(open ? 'collapsed' : 'open')}
          className="flex min-h-9 flex-1 items-center gap-3 rounded-control text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="text-body-sm font-bold">{current ? 'Подготовим страницу для гостей' : 'Всё готово для первых гостей'}</span>
          <span role="status" className="text-caption text-muted-foreground">{count} из 4</span>
          {open ? <ChevronUp size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}
        </button>
        <IconButton label="Скрыть обучение" onClick={() => onVisibility('hidden')}><X size={16} aria-hidden /></IconButton>
      </div>
      {open && (
        <div id="constructor-learning-content" className="pb-1">
          <ol className="grid grid-cols-4 gap-2">
            {LEARNING_STEPS.map((step, index) => {
              const done = state.completed.includes(step)
              return (
                <li key={step}>
                  <button
                    type="button"
                    onClick={() => { setActive(step); onAction(step) }}
                    className={cn('flex min-h-10 w-full items-center gap-2 rounded-control border px-3 py-2 text-left text-body-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', step === explained ? 'border-primary/40 bg-primary/5 font-semibold' : 'border-transparent hover:bg-accent')}
                  >
                    <span aria-hidden className={cn('flex size-5 shrink-0 items-center justify-center rounded-full text-caption', done ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                      {done ? <Check size={13} /> : index + 1}
                    </span>
                    {STEPS[step].title}
                    {done && <span className="sr-only"> — выполнено</span>}
                  </button>
                </li>
              )
            })}
          </ol>
          <div className="mt-2 flex items-center justify-between gap-4">
            <p className="text-body-sm text-muted-foreground">{explained ? STEPS[explained].description : 'Вы освоили основы. Страницу можно менять в любое время — ссылка останется прежней.'}</p>
            <Button variant="ghost" size="sm" className="shrink-0" onClick={onGifts}>Добавить подарки · необязательно</Button>
          </div>
        </div>
      )}
    </section>
  )
}
