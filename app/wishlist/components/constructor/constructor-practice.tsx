'use client'

import { driver, type DriveStep } from 'driver.js'
import 'driver.js/dist/driver.css'
import { MousePointer2 } from 'lucide-react'
import { useEffect, useEffectEvent, useState } from 'react'
import { createPortal } from 'react-dom'
import styles from './constructor-practice.module.css'

export type PracticeDrop = { sourceId: string; targetId: string; edge: 'top' | 'bottom' }
export type PracticeStep =
  | { kind: 'select'; targetId: string }
  | { kind: 'inspector' | 'add' | 'library' | 'finish' }
  | ({ kind: 'drag' } & PracticeDrop)

function promptFor(step: PracticeStep): DriveStep {
  switch (step.kind) {
    case 'select':
      return {
        element: `[data-block-id="${CSS.escape(step.targetId)}"]`,
        popover: { title: 'Выберите блок', instruction: 'Нажмите на блок в рамке. Справа откроются его настройки.', side: 'top' },
      }
    case 'inspector':
      return {
        element: '[data-practice="inspector"]',
        popover: { title: 'Настройки блока справа', description: 'Здесь можно изменить содержимое и оформление выбранного блока.', side: 'left', nextBtnText: 'Попробовать добавить блок' },
      }
    case 'add':
      return {
        element: '[data-practice="add"] button',
        popover: { title: 'Откройте библиотеку', instruction: 'Нажмите «+» слева.', side: 'right' },
      }
    case 'library':
      return {
        element: '[data-practice="library"]',
        popover: { title: 'Выберите блок в библиотеке', instruction: 'Нажмите на любой блок, например «Цитата». Он появится на странице.', side: 'right' },
      }
    case 'drag':
      return {
        element: '[data-practice-grip]',
        allowPageInteraction: true,
        popover: { title: 'Поставьте блоки рядом', description: 'Возьмитесь за «Тяните отсюда» и отпустите блок у отмеченного правого края соседа.', side: 'top', nextBtnText: 'Поставить рядом кнопкой' },
      }
    case 'finish':
      return {
        popover: { title: 'Блоки стоят рядом', description: 'Край блока ставит их в один ряд. Если отпустить между рядами, блок займёт отдельную строку.', nextBtnText: 'Готово' },
      }
  }
}

export function ConstructorPractice({ step, dragging, onClose, onContinue }: {
  step: PracticeStep
  dragging: boolean
  onClose: () => void
  onContinue: () => void
}) {
  const close = useEffectEvent(onClose)
  const proceed = useEffectEvent(onContinue)
  const isDragging = useEffectEvent(() => dragging)

  useEffect(() => {
    const prompt = promptFor(step)
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let disposed = false
    const tour = driver({
      overlayOpacity: step.kind === 'drag' ? 0 : 0.48,
      overlayClickBehavior: 'none',
      stageRadius: 12,
      stagePadding: step.kind === 'drag' ? 3 : 6,
      animate: !reducedMotion,
      scrollIntoView: false,
      allowKeyboardControl: false,
      focus: step.kind === 'select' ? 'none' : step.kind === 'drag' ? 'popover' : 'element',
      popoverClass: `constructor-practice ${styles.tip}`,
      closeBtnLabel: 'Закрыть практику',
      onDestroyed: () => { if (!disposed) close() },
    })

    const element = typeof prompt.element === 'string' ? document.querySelector<HTMLElement>(prompt.element) : null
    if (prompt.element && !element) {
      close()
      return
    }
    if (step.kind === 'select') {
      element?.scrollIntoView({ block: 'center', behavior: 'instant' })
      element?.focus({ preventScroll: true })
    }
    if (step.kind === 'drag') element?.scrollIntoView({ block: 'center', behavior: 'instant' })

    const canContinue = Boolean(prompt.popover?.nextBtnText)
    tour.highlight({
      ...prompt,
      popover: {
        ...prompt.popover,
        showButtons: canContinue ? ['next', 'close'] : ['close'],
        onNextClick: () => proceed(),
      },
    })

    function dismiss(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (!isDragging()) {
        event.preventDefault()
        event.stopPropagation()
      }
      close()
    }
    window.addEventListener('keydown', dismiss, true)
    return () => {
      disposed = true
      window.removeEventListener('keydown', dismiss, true)
      tour.destroy()
    }
  // Effect Events read the current handlers without remounting Driver on draft edits.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

  return step.kind === 'drag' && !dragging ? <DragPointer sourceId={step.sourceId} targetId={step.targetId} /> : null
}

function DragPointer({ sourceId, targetId }: Pick<PracticeDrop, 'sourceId' | 'targetId'>) {
  const [path, setPath] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const source = document.querySelector(`[data-block-id="${CSS.escape(sourceId)}"] [data-practice-grip]`)
    const target = document.querySelector(`[data-block-id="${CSS.escape(targetId)}"] [data-practice-drop]`)
    if (!source || !target) return
    let frame = 0
    function schedule() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const from = source?.getBoundingClientRect()
        const to = target?.getBoundingClientRect()
        if (!from || !to || to.bottom < 105 || to.top > window.innerHeight || from.top < 105 || from.top > window.innerHeight) {
          setPath(null)
          return
        }
        const x = from.left + from.width / 2
        const y = from.top + from.height / 2
        setPath({ x, y, dx: to.left + to.width / 2 - x, dy: to.top + to.height / 2 - y })
      })
    }
    const observer = new ResizeObserver(schedule)
    observer.observe(source)
    observer.observe(target)
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedule, true)
    schedule()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedule, true)
    }
  }, [sourceId, targetId])

  if (!path) return null
  return createPortal(
    <MousePointer2 aria-hidden className={styles.pointer} style={{
      left: path.x, top: path.y, '--practice-dx': `${path.dx}px`, '--practice-dy': `${path.dy}px`,
    } as React.CSSProperties} />,
    document.body,
  )
}
