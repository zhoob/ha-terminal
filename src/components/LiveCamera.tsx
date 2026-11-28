// Live camera over WebRTC, negotiated through Home Assistant's websocket
// (HA's built-in go2rtc). No camera credentials ever reach the browser.
//
// The <video> stays mounted the whole time. Until it is actually playing (first
// connect, or a reconnect after a drop) the still image sits on top, so the
// picture never flashes black or jumps between shapes.
import { useEffect, useRef, useState } from 'react'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { CameraImage } from './CameraImage'

type OfferEvent =
  | { type: 'session'; session_id: string }
  | { type: 'answer'; answer: string }
  | { type: 'candidate'; candidate: RTCIceCandidateInit }
  | { type: 'error'; code: string; message: string }

type ClientConfig = { configuration?: RTCConfiguration; dataChannel?: string }

type Status = 'connecting' | 'live' | 'failed'

/** Give up on a connection attempt that hasn't produced video by then. */
const START_TIMEOUT_MS = 15000
/** A live stream that stays "disconnected" this long is treated as dropped. */
const DROP_GRACE_MS = 6000
/** After a failure or drop, try again this often. */
const RETRY_MS = 20000

type Props = {
  /** Camera that supports WebRTC. */
  stream: string
  /** Still-image camera for the fallback. */
  fallback: string
  className?: string
  /** Show a retry button on failure (not inside another button). */
  allowRetry?: boolean
  /** No badge or frame; for embedding in custom shapes (the Void lens). */
  bare?: boolean
  /** How the video fills its box. Default "cover". */
  fit?: 'cover' | 'contain'
  /** Called with width / height once the stream's real size is known. */
  onAspect?: (ratio: number) => void
}

export function LiveCamera({ stream, fallback, className, allowRetry, bare, fit = 'cover', onAspect }: Props) {
  const connection = useHa((s) => s.connection)
  const video = useRef<HTMLVideoElement>(null)
  const [status, setStatus] = useState<Status>('connecting')
  const [attempt, setAttempt] = useState(0)
  const [failedOnce, setFailedOnce] = useState(false)
  const aspectCb = useRef(onAspect)
  useEffect(() => {
    aspectCb.current = onAspect
  })

  // One connection attempt per `attempt`.
  useEffect(() => {
    const el = video.current
    if (!connection || !el) return
    let closed = false
    let unsub: (() => void) | undefined
    let sessionId: string | undefined
    let dropTimer: ReturnType<typeof setTimeout> | undefined
    const pending: RTCIceCandidateInit[] = []
    const pc = new RTCPeerConnection()

    const fail = () => {
      if (closed) return
      setStatus('failed')
      setFailedOnce(true)
      cleanup()
    }
    const startTimer = setTimeout(fail, START_TIMEOUT_MS)

    const onPlaying = () => {
      clearTimeout(startTimer) // it works: no more start deadline
      setStatus('live')
      if (el.videoWidth && el.videoHeight) aspectCb.current?.(el.videoWidth / el.videoHeight)
    }
    const onResize = () => {
      if (el.videoWidth && el.videoHeight) aspectCb.current?.(el.videoWidth / el.videoHeight)
    }
    el.addEventListener('playing', onPlaying)
    el.addEventListener('resize', onResize)

    const sendCandidate = (candidate: RTCIceCandidateInit) => {
      if (!sessionId) return pending.push(candidate)
      void connection
        .sendMessagePromise({ type: 'camera/webrtc/candidate', entity_id: stream, session_id: sessionId, candidate })
        .catch(() => undefined)
    }

    pc.ontrack = (e) => {
      if (e.streams[0] && el.srcObject !== e.streams[0]) el.srcObject = e.streams[0]
    }
    pc.onicecandidate = (e) => {
      if (e.candidate) sendCandidate(e.candidate.toJSON())
    }
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState
      if (s === 'failed' || s === 'closed') fail()
      else if (s === 'disconnected') dropTimer = setTimeout(fail, DROP_GRACE_MS)
      else if (s === 'connected') clearTimeout(dropTimer)
    }

    async function start() {
      try {
        const config = await connection!
          .sendMessagePromise<ClientConfig>({ type: 'camera/webrtc/get_client_config', entity_id: stream })
          .catch(() => ({}) as ClientConfig)
        if (config.configuration) pc.setConfiguration(config.configuration)
        if (config.dataChannel) pc.createDataChannel(config.dataChannel)
        pc.addTransceiver('video', { direction: 'recvonly' })
        pc.addTransceiver('audio', { direction: 'recvonly' })
        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        if (closed) return

        unsub = await connection!.subscribeMessage<OfferEvent>(
          async (ev) => {
            if (closed) return
            if (ev.type === 'session') {
              sessionId = ev.session_id
              pending.splice(0).forEach(sendCandidate)
            } else if (ev.type === 'answer') {
              await pc.setRemoteDescription({ type: 'answer', sdp: ev.answer })
            } else if (ev.type === 'candidate') {
              await pc.addIceCandidate(ev.candidate).catch(() => undefined)
            } else if (ev.type === 'error') {
              fail()
            }
          },
          { type: 'camera/webrtc/offer', entity_id: stream, offer: offer.sdp },
        )
      } catch {
        fail()
      }
    }

    const cleanup = () => {
      closed = true
      clearTimeout(startTimer)
      clearTimeout(dropTimer)
      el.removeEventListener('playing', onPlaying)
      el.removeEventListener('resize', onResize)
      unsub?.()
      pc.close()
    }

    void start()
    return cleanup
  }, [connection, stream, attempt])

  // After a failure, quietly try again; the still image stays up meanwhile.
  useEffect(() => {
    if (status !== 'failed') return
    const t = setTimeout(() => {
      setStatus('connecting')
      setAttempt((a) => a + 1)
    }, RETRY_MS)
    return () => clearTimeout(t)
  }, [status])

  const showStill = status !== 'live' && failedOnce

  return (
    <div className={cn('relative aspect-video w-full overflow-hidden bg-black', className)}>
      <video
        ref={video}
        autoPlay
        muted
        playsInline
        className={cn('size-full', fit === 'contain' ? 'object-contain' : 'object-cover')}
        aria-label="Live camera"
      />
      {showStill && (
        <div className="absolute inset-0 [&_img]:size-full [&_img]:object-cover [&>span]:size-full">
          <CameraImage entityId={fallback} refreshMs={10000} />
        </div>
      )}
      {showStill && allowRetry && status === 'failed' && (
        <button
          type="button"
          onClick={() => {
            setStatus('connecting')
            setAttempt((a) => a + 1)
          }}
          className="absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-xs text-white/80 backdrop-blur hover:text-white"
        >
          Live unavailable, retry now
        </button>
      )}
      {!bare && (
        <span className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium tracking-wider text-white/85 uppercase backdrop-blur">
          <span className={cn('size-1.5 rounded-full', status === 'live' ? 'animate-pulse bg-rose-400' : 'bg-white/50')} />
          {status === 'live' ? 'Live' : showStill ? 'Still' : 'Connecting'}
        </span>
      )}
    </div>
  )
}
