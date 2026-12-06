import PressButton from './PressButton'
import SelectionRail from './SelectionRail'
import { GlassCard, GlassInput } from '@zakisheriff/liquid-glass'
import { useGlassAvailable, useGlassSurfaceBending } from '../services/useLiquidGlass'

export function GlassAction({ className, icon, size, variant, tint, destructive, children, ...props }) {
  return (
    <PressButton type="button" className={className} {...props}>
      {icon}
      {children}
    </PressButton>
  )
}

export function GlassChoices({ options, value, onChange, className, 'aria-label': label }) {
  return (
    <SelectionRail className={className} role="group" aria-label={label}>
      {options.map((option, index) => (
        <PressButton key={option} type="button" aria-pressed={value === index} onClick={() => onChange(index)}>
          {option}
        </PressButton>
      ))}
    </SelectionRail>
  )
}

export function GlassPanel({ className, style, ...props }) {
  const available = useGlassAvailable()
  const bending = useGlassSurfaceBending()
  if (available && bending)
    return <GlassCard className={`ps-glass-surface ${className}`} padding="0" radius="var(--corner-panel)" style={style} {...props} />
  // Phones and weak devices: the same frosted panel in CSS, without building a refraction map.
  if (available)
    return (
      <div
        className={`lg-glass lg-glass--host lg-card ps-glass-surface ${className}`}
        style={{ borderRadius: 'var(--corner-panel)', ...style }}
        {...props}
      />
    )
  return <div className={className} style={style} {...props} />
}

export function GlassSearch({ className = '', ...props }) {
  const available = useGlassAvailable()
  return available ? (
    <GlassInput type="search" className={`ps-glass-search ${className}`} {...props} />
  ) : (
    <input type="search" className={`input ps-glass-search ${className}`} {...props} />
  )
}
