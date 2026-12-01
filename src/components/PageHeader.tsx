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
    <div className="mb-8 lg:mb-10">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          {eyebrow && (
            <p className="eyebrow eyebrow-cyan mb-3 flex items-center gap-2">
              <span className="inline-block h-px w-6 bg-gradient-to-r from-cyan-300/80 to-transparent" />
              {eyebrow}
            </p>
          )}
          <h1 className="display-title text-[clamp(2rem,5vw,3.6rem)] text-gradient">{title}</h1>
          {description && (
            <p className="mt-3 max-w-xl text-[13.5px] leading-relaxed text-mist/85 sm:text-sm">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  )
}
