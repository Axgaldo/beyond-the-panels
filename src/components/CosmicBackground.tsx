import { useEffect, useRef } from 'react'
import { usePrefsStore } from '@/store/prefs'

interface Star {
  x: number
  y: number
  radius: number
  alpha: number
  twinkle: number
  phase: number
  drift: number
}

function makeStars(count: number, width: number, height: number): Star[] {
  let seed = 1937
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  return Array.from({ length: count }, () => ({
    x: random() * width,
    y: random() * height,
    radius: random() < 0.86 ? random() * 1.1 + 0.25 : random() * 1.9 + 1.1,
    alpha: random() * 0.55 + 0.28,
    twinkle: random() * 0.9 + 0.35,
    phase: random() * Math.PI * 2,
    drift: (random() - 0.5) * 0.012,
  }))
}

export function CosmicBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const reduceMotion = usePrefsStore((state) => state.reduceMotion)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return

    let width = 0
    let height = 0
    let stars: Star[] = []
    let frame = 0
    let running = true
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      const density = Math.min(260, Math.round((width * height) / 9000))
      stars = makeStars(Math.max(110, density), width, height)
    }

    const render = (time: number) => {
      if (!running) return
      context.clearRect(0, 0, width, height)

      for (const star of stars) {
        const twinkle = reduceMotion
          ? 1
          : 0.65 + Math.sin(time * 0.0009 * star.twinkle + star.phase) * 0.35
        const x = star.x + (reduceMotion ? 0 : time * star.drift)
        context.beginPath()
        context.arc(((x % width) + width) % width, star.y, star.radius, 0, Math.PI * 2)
        context.fillStyle = `rgba(${star.radius > 1.4 ? '196, 222, 255' : '238, 234, 255'}, ${
          star.alpha * twinkle
        })`
        context.fill()
      }

      if (!reduceMotion) frame = window.requestAnimationFrame(render)
    }

    resize()
    render(0)
    if (!reduceMotion) frame = window.requestAnimationFrame(render)

    const onResize = () => {
      resize()
      if (reduceMotion) render(0)
    }
    window.addEventListener('resize', onResize)

    return () => {
      running = false
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', onResize)
    }
  }, [reduceMotion])

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_-10%,rgba(48,34,110,0.35),transparent_60%)]" />
      <canvas ref={canvasRef} className="starfield opacity-90" />
      <div
        className="aurora h-[520px] w-[520px] -left-[140px] top-[8%]"
        style={{
          background:
            'radial-gradient(circle, rgba(59,86,180,0.42) 0%, rgba(25,40,105,0.16) 46%, transparent 70%)',
        }}
      />
      <div
        className="aurora h-[620px] w-[620px] -right-[180px] top-[32%]"
        style={{
          background:
            'radial-gradient(circle, rgba(138,58,170,0.34) 0%, rgba(74,31,110,0.14) 46%, transparent 72%)',
          animationDelay: '-9s',
        }}
      />
      <div
        className="aurora h-[520px] w-[520px] left-[34%] bottom-[-22%]"
        style={{
          background:
            'radial-gradient(circle, rgba(86,43,150,0.3) 0%, rgba(40,22,85,0.12) 48%, transparent 72%)',
          animationDelay: '-16s',
        }}
      />
      <div className="orbit-ring left-1/2 top-[-46rem] h-[80rem] w-[80rem] -translate-x-1/2 opacity-60" />
      <div className="orbit-ring left-1/2 top-[-38rem] h-[66rem] w-[66rem] -translate-x-1/2 opacity-40" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,3,15,0)_0%,rgba(5,3,15,0.28)_70%,rgba(5,3,15,0.72)_100%)]" />
      <div className="absolute inset-0 opacity-[0.035] mix-blend-soft-light [background-image:radial-gradient(rgba(255,255,255,0.7)_0.5px,transparent_0.5px)] [background-size:3px_3px]" />
    </div>
  )
}
