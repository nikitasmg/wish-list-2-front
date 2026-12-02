import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { sharePreview } from '@/shared/share-preview'

type Preview = ReturnType<typeof sharePreview>

const fonts = Promise.all(['Regular', 'Bold'].map(weight =>
  readFile(path.join(process.cwd(), `assets/fonts/NotoSans-${weight}.ttf`))))

/** Не следуем редиректам с доверенного хоста на произвольный адрес. */
async function coverData(url: string): Promise<string | null> {
  if (!url) return null
  try {
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(4000), next: { revalidate: 300 } })
    const mime = response.headers.get('content-type')?.split(';')[0]
    if (!response.ok || !mime || !['image/png', 'image/jpeg', 'image/webp'].includes(mime)) return null
    const reader = response.body?.getReader()
    if (!reader) return null
    const chunks: Uint8Array[] = []
    let length = 0
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        length += value.length
        if (length > 5 * 1024 * 1024) return null
        chunks.push(value)
      }
    } finally {
      await reader.cancel()
    }
    return `data:${mime};base64,${Buffer.concat(chunks).toString('base64')}`
  } catch {
    return null
  }
}

function Card({ preview, image }: { preview: Preview; image: string | null }) {
  // Emoji в next/og требуют внешнего CDN. В PNG оставляем текст, а украшение
  // рисуем локальным SVG; оригинальные emoji сохраняются в OG title/description.
  const imageText = (text: string) => text.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\uFE0F\u200D\u20E3]/gu, '').trim()
  const p = { ...preview, title: imageText(preview.title) || 'Ваш вишлист', description: imageText(preview.description) }
  return <div style={{ display: 'flex', width: '100%', height: '100%', background: p.background, color: p.foreground, fontFamily: 'Noto', padding: 56, position: 'relative', overflow: 'hidden' }}>
    <div style={{ display: 'flex', position: 'absolute', width: 540, height: 540, borderRadius: 540, background: p.accent, opacity: 0.08, top: -260, right: -80 }} />
    <div style={{ display: 'flex', flexDirection: 'column', width: 620, paddingRight: 40 }}>
      <div style={{ display: 'flex', color: p.accent, fontSize: 20, fontWeight: 700, letterSpacing: 3, marginBottom: 26 }}>ВАС ПРИГЛАШАЮТ</div>
      <div style={{ display: 'flex', fontSize: p.title.length > 55 ? 44 : 56, fontWeight: 700, lineHeight: 1.12, overflowWrap: 'anywhere', maxHeight: 260, overflow: 'hidden' }}>{p.title}</div>
      <div style={{ display: 'flex', fontSize: 24, lineHeight: 1.45, color: p.muted, marginTop: 24, maxHeight: 110, overflow: 'hidden', overflowWrap: 'anywhere' }}>{p.description}</div>
      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 'auto', gap: 8 }}>
        <div style={{ display: 'flex', fontSize: 25, fontWeight: 700 }}>Просто намекни</div>
        <div style={{ display: 'flex', fontSize: 17, color: p.muted }}>prosto-namekni.ru</div>
      </div>
    </div>
    <div style={{ display: 'flex', width: 468, height: 468, alignSelf: 'center', borderRadius: 36, overflow: 'hidden', border: `2px solid ${p.accent}`, background: p.accent, alignItems: 'center', justifyContent: 'center', transform: 'rotate(3deg)' }}>
      {image
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={image} alt="" width={468} height={468} style={{ objectFit: 'cover' }} />
        : <svg width="220" height="220" viewBox="0 0 24 24" fill="none" stroke={p.background} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="8" width="18" height="4" rx="1" /><path d="M5 12v9h14v-9M12 8v13M12 8H7.5A2.5 2.5 0 1 1 10 5.5L12 8Zm0 0h4.5A2.5 2.5 0 1 0 14 5.5L12 8Z" />
        </svg>}
    </div>
  </div>
}

export async function renderShareImage(preview: Preview): Promise<Response> {
  const [regular, bold] = await fonts
  const image = await coverData(preview.cover)
  const options = {
    width: 1200, height: 630,
    fonts: [
      { name: 'Noto', data: regular, weight: 400 as const, style: 'normal' as const },
      { name: 'Noto', data: bold, weight: 700 as const, style: 'normal' as const },
    ],
  }
  try {
    // Рендер ленивый: чтение тела нужно здесь, чтобы поймать ошибку декодирования фото.
    const png = await new ImageResponse(<Card preview={preview} image={image} />, options).arrayBuffer()
    return new Response(png, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=300' } })
  } catch {
    const png = await new ImageResponse(<Card preview={preview} image={null} />, options).arrayBuffer()
    return new Response(png, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=300' } })
  }
}
