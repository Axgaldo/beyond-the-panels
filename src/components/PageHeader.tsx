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
    <div className="mb-6 lg:mb-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          {eyebrow && (
            <p className="eyebrow eyebrow-cyan mb-2.5 flex items-center gap-2">
              <span className="inline-block h-[3px] w-7 bg-comic-red" />
              {eyebrow}
            </p>
          )}
          <h1 className="display-title text-[clamp(2.7rem,8vw,5.2rem)]">{title}</h1>
          <span className="mt-3 block h-[5px] w-20 bg-comic-yellow" aria-hidden="true" />
          {description && (
            <p className="mt-3 max-w-xl text-[13px] leading-relaxed text-mist/80 sm:text-[13.5px]">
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
