import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, Loader2, RefreshCw } from 'lucide-react'
import { Modal } from '@/components/Modal'
import { useI18n } from '@/i18n'
import { normalizeIsbn } from './types'

/**
 * ISBN barcode scanner (§20.4 Phase A). Uses the tiny native BarcodeDetector
 * when the browser has it — polling the live <video> keeps the camera stream
 * under our control — and falls back to the bundled @zxing/browser reader.
 * Whatever the path, the camera is released on close, on retry and on unmount:
 * a failed scan must never leave the camera light on.
 */

interface DetectedBarcode {
  rawValue?: string
}

interface BarcodeDetectorLike {
  detect: (source: CanvasImageSource) => Promise<DetectedBarcode[]>
}

type BarcodeDetectorConstructor = new (options?: {
  formats?: string[]
}) => BarcodeDetectorLike

type ScannerStatus = 'starting' | 'scanning' | 'blocked' | 'failed'

const NOT_FOUND_AFTER_MS = 12_000
const POLL_MS = 400

function getBarcodeDetector(): BarcodeDetectorConstructor | null {
  if (typeof window === 'undefined') return null
  const candidate = (window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor })
    .BarcodeDetector
  return typeof candidate === 'function' ? candidate : null
}

export function IsbnScanner({
  open,
  onDetected,
  onClose,
}: {
  open: boolean
  onDetected: (isbn: string) => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const intervalRef = useRef<number | null>(null)
  const hintTimerRef = useRef<number | null>(null)
  const controlsRef = useRef<{ stop: () => void } | null>(null)
  const stoppedRef = useRef(true)
  /** Invalidates an in-flight start when the camera is stopped or restarted. */
  const generationRef = useRef(0)
  const handledRef = useRef(false)
  const onDetectedRef = useRef(onDetected)

  const [status, setStatus] = useState<ScannerStatus>('starting')
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    onDetectedRef.current = onDetected
  }, [onDetected])

  const stopCamera = useCallback(() => {
    stoppedRef.current = true
    generationRef.current += 1

    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current)
      hintTimerRef.current = null
    }

    const controls = controlsRef.current
    controlsRef.current = null
    if (controls) {
      try {
        controls.stop()
      } catch {
        // The reader may already be stopped.
      }
    }

    const stream = streamRef.current
    streamRef.current = null
    if (stream) {
      for (const track of stream.getTracks()) track.stop()
    }

    const video = videoRef.current
    if (video) {
      try {
        video.pause()
      } catch {
        // Nothing to pause.
      }
      video.srcObject = null
    }
  }, [])

  const startCamera = useCallback(async () => {
    stopCamera()
    const generation = generationRef.current
    stoppedRef.current = false
    handledRef.current = false
    setNotFound(false)
    setStatus('starting')

    let stream: MediaStream
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('blocked')
        stoppedRef.current = true
        return
      }
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      })
    } catch {
      stoppedRef.current = true
      setStatus('blocked')
      return
    }

    // The modal may have closed, or a newer attempt started, while the
    // permission prompt was up.
    if (stoppedRef.current || generationRef.current !== generation) {
      for (const track of stream.getTracks()) track.stop()
      return
    }

    streamRef.current = stream
    const video = videoRef.current
    if (!video) {
      stopCamera()
      return
    }

    video.srcObject = stream
    try {
      await video.play()
    } catch {
      // Autoplay of a muted inline stream is normally allowed; the detector
      // still works on frames once the browser starts rendering.
    }

    if (stoppedRef.current || generationRef.current !== generation) {
      for (const track of stream.getTracks()) track.stop()
      return
    }

    setStatus('scanning')
    hintTimerRef.current = window.setTimeout(() => setNotFound(true), NOT_FOUND_AFTER_MS)

    const accept = (raw: string): boolean => {
      const clean = normalizeIsbn(raw)
      // Not every EAN-13 is an ISBN: keep scanning on a mismatch.
      if (!clean) return false
      if (handledRef.current) return true
      handledRef.current = true
      stopCamera()
      onDetectedRef.current(clean)
      return true
    }

    const Detector = getBarcodeDetector()
    if (Detector) {
      let detector: BarcodeDetectorLike
      try {
        detector = new Detector({ formats: ['ean_13'] })
      } catch {
        // Some builds expose the constructor without EAN-13 support.
        setStatus('failed')
        stopCamera()
        return
      }
      let busy = false
      intervalRef.current = window.setInterval(() => {
        if (stoppedRef.current || busy) return
        const element = videoRef.current
        if (!element || element.readyState < 2) return
        busy = true
        void detector
          .detect(element)
          .then((codes) => {
            for (const code of codes) {
              if (code.rawValue && accept(code.rawValue)) return
            }
          })
          .catch(() => {
            // A dropped frame is not a failure; keep scanning.
          })
          .finally(() => {
            busy = false
          })
      }, POLL_MS)
      return
    }

    try {
      const { BarcodeFormat, BrowserMultiFormatReader } = await import('@zxing/browser')
      if (stoppedRef.current || generationRef.current !== generation) return
      const reader = new BrowserMultiFormatReader()
      reader.possibleFormats = [BarcodeFormat.EAN_13]
      const controls = await reader.decodeFromStream(stream, video, (result) => {
        if (result) accept(result.getText())
      })
      if (stoppedRef.current || generationRef.current !== generation) {
        try {
          controls.stop()
        } catch {
          // Already stopped.
        }
        return
      }
      controlsRef.current = controls
    } catch {
      if (!stoppedRef.current) {
        setStatus('failed')
        stopCamera()
      }
    }
  }, [stopCamera])

  useEffect(() => {
    if (!open) {
      stopCamera()
      setStatus('starting')
      setNotFound(false)
      return
    }

    void startCamera()
    return () => {
      stopCamera()
    }
  }, [open, startCamera, stopCamera])

  useEffect(() => () => stopCamera(), [stopCamera])

  const retry = () => {
    void startCamera()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('scan.title')}
      description={t('scan.hint')}
      size="sm"
    >
      <div className="relative overflow-hidden rounded-lg">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="aspect-[4/3] w-full rounded-lg bg-black/40 object-cover"
        />
        {status === 'scanning' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-4 rounded-md border border-comic-yellow/45"
          />
        )}
        {status === 'starting' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/30">
            <Loader2 size={18} className="animate-spin text-comic-yellow" />
            <span className="text-[10.5px] text-mist/70">{t('common.loading')}</span>
          </div>
        )}
        {status !== 'starting' && status !== 'scanning' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 px-4 text-center">
            <Camera size={18} className="text-mist/50" />
            <p className="text-[10.5px] leading-relaxed text-mist/70">
              {status === 'blocked' ? t('scan.permission') : t('errors.generic')}
            </p>
          </div>
        )}
      </div>

      {(status === 'blocked' || status === 'failed') && (
        <button type="button" className="btn btn-secondary btn-sm mt-3 w-full justify-center" onClick={retry}>
          <RefreshCw size={12} />
          {t('scan.retry')}
        </button>
      )}

      {status === 'scanning' && notFound && (
        <p className="mt-3 text-center text-[10.5px] leading-relaxed text-mist/55">
          {t('scan.notFound')}
        </p>
      )}
    </Modal>
  )
}
