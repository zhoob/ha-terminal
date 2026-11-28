import { CameraOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useEntity } from '@/ha/store'

/**
 * Camera snapshot through HA's camera proxy (entity_picture carries a
 * short-lived access token from HA). Loads the next frame off-screen and
 * swaps it in when ready, so a slow camera never stacks up requests or
 * flashes blank.
 */
export function CameraImage({ entityId, refreshMs }: { entityId: string; refreshMs: number }) {
  const camera = useEntity(entityId)
  const pic = camera?.attributes.entity_picture as string | undefined
  const [src, setSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!pic) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>

    const load = () => {
      const url = `${pic}&_=${Date.now()}`
      const img = new Image()
      img.onload = () => {
        if (cancelled) return
        setSrc(url)
        setFailed(false)
        timer = setTimeout(load, refreshMs)
      }
      img.onerror = () => {
        if (cancelled) return
        setFailed(true)
        timer = setTimeout(load, Math.max(refreshMs, 30000))
      }
      img.src = url
    }

    load()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [pic, refreshMs])

  if (!src) {
    return (
      <span className="grid aspect-video w-full place-items-center text-muted">
        <span className="flex items-center gap-2 text-sm">
          {failed ? (
            <>
              <CameraOff className="size-5" strokeWidth={1.75} aria-hidden />
              Camera unavailable
            </>
          ) : (
            'Loading camera…'
          )}
        </span>
      </span>
    )
  }

  return (
    <img
      src={src}
      alt={`${(camera?.attributes.friendly_name as string) ?? 'Camera'} snapshot`}
      className="aspect-video w-full object-cover"
    />
  )
}
