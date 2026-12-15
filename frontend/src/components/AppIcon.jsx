import Icon from './Icon'

// The app's own icon names, drawn with Hairline icons.
const NAMES = { document: 'file', search: 'search', pen: 'pencil', arrow: 'chevron-right', flag: 'flag', check: 'check' }

export default function AppIcon({ name = 'document', size = 22 }) {
  return <Icon name={NAMES[name] || 'file'} size={size} />
}
