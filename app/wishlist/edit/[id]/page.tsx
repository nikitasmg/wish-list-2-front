'use client'

import { OwnedWishlist } from '@/components/owned-wishlist'
import { ConstructorEditor } from '@/app/wishlist/components/constructor-editor'
import { useParams } from 'next/navigation'
import * as React from 'react'

export default function Page() {
  const { id } = useParams()
  return <OwnedWishlist id={id as string}>{wishlist => <ConstructorEditor wishlist={wishlist} />}</OwnedWishlist>
}
