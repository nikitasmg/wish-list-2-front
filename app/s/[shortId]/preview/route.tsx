import { getShareWishlist } from '@/lib/wishlist-share'
import { renderShareImage } from '@/lib/share-preview-image'
import { sharePreview } from '@/shared/share-preview'

export const runtime = 'nodejs'

export async function GET(_request: Request, { params }: { params: Promise<{ shortId: string }> }) {
  const { shortId } = await params
  return renderShareImage(sharePreview(await getShareWishlist(shortId)))
}
