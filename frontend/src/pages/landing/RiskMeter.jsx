/** Three rising bars; `level` of them are lit (1 low, 2 medium, 3 high). Decorative: the label beside it names the level. */
export default function RiskMeter({ level }) {
  return (
    <span className="ps-risk-meter" aria-hidden="true">
      {[1, 2, 3].map(bar => (
        <i key={bar} data-off={bar > level ? '' : undefined} />
      ))}
    </span>
  )
}
