// Adapted from Bencho's free Context meter (Lorenzo Cabra, MIT).
// Real document characters replace demo token bands; CSS replaces motion dependencies.
export default function DocumentMeter({ value, limit = 100000 }) {
  const count = Math.max(0, Number(value) || 0)
  const ratio = Math.min(1, count / limit)
  const chars = count.toLocaleString().split('')
  return (
    <div className="ps-document-meter" data-full={count >= limit || undefined}>
      <div className="ps-document-meter__figure">
        <span aria-label={`${count.toLocaleString()} of ${limit.toLocaleString()} characters`}>
          <span className="ps-meter-roll" aria-hidden="true">
            {chars.map((c, i) => {
              const place = chars.length - 1 - i
              return /[0-9]/.test(c) ? (
                <span className="ps-meter-wheel" key={`p${place}`}>
                  <span key={c} className="ps-meter-digit">
                    {c}
                  </span>
                </span>
              ) : (
                <span key={`s${place}`}>{c}</span>
              )
            })}
          </span>
        </span>
        <span> / {limit.toLocaleString()} characters</span>
      </div>
      <div className="ps-document-meter__track" aria-hidden="true">
        <i style={{ flexGrow: ratio }} />
        <i style={{ flexGrow: 1 - ratio }} />
      </div>
    </div>
  )
}
