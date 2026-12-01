import { useEffect, useState } from 'react'
import { getPageImageUrl } from './image'

export function usePageImageUrl(imageId?: string): string | undefined {
  const [url, setUrl] = useState<string | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    if (!imageId) {
      setUrl(undefined)
      return
    }
    void getPageImageUrl(imageId).then((value) => {
      if (!cancelled) setUrl(value)
    })
    return () => {
      cancelled = true
    }
  }, [imageId])

  return url
}
