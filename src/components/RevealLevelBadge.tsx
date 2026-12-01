import { Compass, Layers, Lock } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { RevealLevel } from '@shared/types'

const CONFIG: Record<
  RevealLevel,
  { labelKey: 'reading.revealPageOnly' | 'reading.revealConfirmed' | 'reading.revealExtended'; className: string; icon: typeof Lock }
> = {
  'page-only': {
    labelKey: 'reading.revealPageOnly',
    className: 'chip chip-cyan',
    icon: Lock,
  },
  'confirmed-context': {
    labelKey: 'reading.revealConfirmed',
    className: 'chip chip-violet',
    icon: Layers,
  },
  extended: {
    labelKey: 'reading.revealExtended',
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
      {short ? t(config.labelKey).split(' ').slice(0, 2).join(' ') : t(config.labelKey)}
    </span>
  )
}
