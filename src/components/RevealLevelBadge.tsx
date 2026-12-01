import { Compass, Layers, Lock } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { RevealLevel } from '@shared/types'

const CONFIG: Record<
  RevealLevel,
  {
    labelKey: 'reading.revealPageOnly' | 'reading.revealConfirmed' | 'reading.revealExtended'
    shortKey:
      | 'reading.revealPageOnlyShort'
      | 'reading.revealConfirmedShort'
      | 'reading.revealExtendedShort'
    className: string
    icon: typeof Lock
  }
> = {
  'page-only': {
    labelKey: 'reading.revealPageOnly',
    shortKey: 'reading.revealPageOnlyShort',
    className: 'chip chip-cyan',
    icon: Lock,
  },
  'confirmed-context': {
    labelKey: 'reading.revealConfirmed',
    shortKey: 'reading.revealConfirmedShort',
    className: 'chip chip-violet',
    icon: Layers,
  },
  extended: {
    labelKey: 'reading.revealExtended',
    shortKey: 'reading.revealExtendedShort',
    className: 'chip chip-amber',
    icon: Compass,
  },
}

export function RevealLevelBadge({
  level,
  short = false,
}: {
  level: RevealLevel
  short?: boolean
}) {
  const { t } = useI18n()
  const config = CONFIG[level]
  const Icon = config.icon
  return (
    <span className={config.className}>
      <Icon size={10} />
      {short ? t(config.shortKey) : t(config.labelKey)}
    </span>
  )
}
