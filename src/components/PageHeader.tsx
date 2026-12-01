import type { ReactNode } from 'react'

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  children,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="mb-5 lg:mb-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          {eyebrow && <p className="eyebrow eyebrow-cyan mb-2">{eyebrow}</p>}
          <h1 className="display-title text-[clamp(2rem,5vw,3.1rem)]">{title}</h1>
          {description && (
            <p className="mt-2 max-w-xl text-[12.5px] leading-relaxed text-mist/70">{description}</p>
          )}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  )
}
