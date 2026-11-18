import { useState } from 'react'
import { TEXT_SIZES, useTextSize } from '../services/readingPreferences'
export default function ReadingSettings() {
  const { size, setSize } = useTextSize()
  const [storageNotice, setStorageNotice] = useState(false)
  return (
    <section className="card settings-section reading-settings" aria-labelledby="reading-settings-title">
      <h2 className="settings-section__title" id="reading-settings-title">
        Display & reading
      </h2>
      <div className="reading-settings__row">
        <div>
          <label className="label" htmlFor="reading-text-size">
            Font size
          </label>
          <p id="reading-size-description" className="form-hint">
            Choose a comfortable size. Applies across Plainsight on this device.
          </p>
        </div>
        <select
          id="reading-text-size"
          className="input"
          aria-describedby="reading-size-description"
          value={size}
          onChange={event => setStorageNotice(!setSize(event.target.value))}
        >
          {TEXT_SIZES.map(option => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <div className="reading-settings__preview" aria-label="Font size preview">
        <span className="refresh-eyebrow">A clearer reading experience</span>
        <h3>Clarity, at your pace.</h3>
        <p>Read the details comfortably, then decide your next move.</p>
      </div>
      {storageNotice && (
        <p role="status" className="form-hint">
          Text size changed for this visit. Your browser couldn’t save the preference.
        </p>
      )}
    </section>
  )
}
