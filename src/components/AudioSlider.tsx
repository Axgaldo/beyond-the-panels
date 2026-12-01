import type { CSSProperties } from 'react'

export function AudioSlider({
  value,
  onChange,
  label,
  disabled = false,
  id,
}: {
  value: number
  onChange: (value: number) => void
  label: string
  disabled?: boolean
  id?: string
}) {
  return (
    <input
      id={id}
      type="range"
      min={0}
      max={1}
      step={0.01}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(Number(event.target.value))}
      className="audio-range disabled:cursor-not-allowed disabled:opacity-40"
      style={{ '--range-fill': `${value * 100}%` } as CSSProperties}
      aria-label={label}
    />
  )
}
