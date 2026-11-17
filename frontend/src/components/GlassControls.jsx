import PressButton from './PressButton'
import SelectionRail from './SelectionRail'
import { GlassButton, GlassCard, GlassInput, GlassSegmented } from '@zakisheriff/liquid-glass'
import { useGlassAvailable } from '../services/useLiquidGlass'

export function GlassAction({ className, icon, size, variant, tint, destructive, children, ...props }) {
  const available = useGlassAvailable()
  return available
    ? <GlassButton className={className} icon={icon} size={size} variant={variant} tint={tint}
        destructive={destructive} {...props}>{children}</GlassButton>
    : <PressButton type="button" className={className} {...props}>{icon}{children}</PressButton>
}

export function GlassChoices({ options, value, onChange, className, 'aria-label': label }) {
  const available = useGlassAvailable()
  return available
    ? <GlassSegmented className={`ps-glass-choices ${className}`} options={options} value={value}
        onChange={onChange} aria-label={label} />
    : <SelectionRail className={className} role="group" aria-label={label}>
        {options.map((option, index) => <PressButton key={option} type="button"
          aria-pressed={value === index} onClick={() => onChange(index)}>{option}</PressButton>)}
      </SelectionRail>
}

export function GlassPanel({ className, ...props }) {
  const available = useGlassAvailable()
  return available
    ? <GlassCard className={`ps-glass-surface ${className}`} padding="0" radius="var(--corner-panel)"
        {...props} />
    : <div className={className} {...props} />
}

export function GlassSearch({ className = '', ...props }) {
  const available = useGlassAvailable()
  return available
    ? <GlassInput type="search" className={`ps-glass-search ${className}`} {...props} />
    : <input type="search" className={`input ps-glass-search ${className}`} {...props} />
}
