/** При перекодировании на сервере теряется EXIF. Рисуем снимок так, как его показывает браузер. */
export async function prepareAvatar(file: File): Promise<File> {
  const limit = 10 * 1024 * 1024
  if (file.size > limit) throw new Error('Выберите фото размером до 10 МБ.')
  // WebP сервер сохраняет как есть, в том числе с анимацией.
  if (file.type === 'image/webp') return file

  const image = new Image()
  const url = URL.createObjectURL(file)
  try {
    image.src = url
    await image.decode()
    const scale = Math.min(1, 1024 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Не удалось подготовить фото.')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.92))
    if (!blob) throw new Error('Не удалось сохранить фото.')
    // Браузеры без кодировщика WebP возвращают PNG.
    return new File([blob], blob.type === 'image/webp' ? 'avatar.webp' : 'avatar.png', { type: blob.type })
  } finally {
    URL.revokeObjectURL(url)
  }
}
