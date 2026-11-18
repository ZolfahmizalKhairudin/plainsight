/** Floating border label, inspired by the Bencho label-input preview. */
export default function LabelField({ id, label, filled = false, children }) {
  return (
    <div className="ps-label-field" data-filled={filled || undefined}>
      {children}
      <label htmlFor={id}>{label}</label>
    </div>
  )
}
