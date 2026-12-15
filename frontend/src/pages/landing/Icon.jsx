import HairlineIcon from '../../components/Icon'

// Landing page icon names, drawn with Hairline icons.
const NAMES = {
  arrow: 'chevron-right',
  down: 'chevron-down',
  file: 'file',
  upload: 'upload',
  check: 'check',
  download: 'download',
  grip: 'grip',
}

export default function Icon({ name, size = 24, ...props }) {
  return <HairlineIcon name={NAMES[name] || name} size={size} {...props} />
}
