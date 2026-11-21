import { useEffect, useRef, useState } from 'react'
import PressButton from '../../components/PressButton'
import SelectionRail from '../../components/SelectionRail'
import { sectionTitle } from '../../services/agreementSections'

// Distinct [PLACEHOLDERS] left in a section's wording.
const blanksIn = body => new Set(String(body || '').match(/\[[^\]\n]+\]/g) || []).size

/** "Edit draft" tab: the section outline (drag to reorder) and the editor for the selected section. */
export default function SectionEditor({
  draft,
  activeIndex,
  busy,
  onSelect,
  onAdd,
  onMove,
  onRemove,
  onTitleChange,
  onSectionChange,
}) {
  const outline = useRef(null)
  const [dragIndex, setDragIndex] = useState(null)
  const [dropIndex, setDropIndex] = useState(null)
  const section = draft.sections[activeIndex]

  // Keep the selected section visible in the outline.
  useEffect(() => {
    const list = outline.current
    const selected = list?.querySelectorAll('.workspace-section-link')[activeIndex]
    if (!selected || list.clientHeight === 0) return
    const bounds = list.getBoundingClientRect(),
      item = selected.getBoundingClientRect()
    if (item.top < bounds.top) list.scrollTop += item.top - bounds.top
    else if (item.bottom > bounds.bottom) list.scrollTop += item.bottom - bounds.bottom
  }, [activeIndex, draft.sections.length])

  const endDrag = () => {
    setDragIndex(null)
    setDropIndex(null)
  }

  return (
    <div className="workspace-editor-layout">
      <aside className="agreement-card workspace-outline">
        <div className="workspace-outline__head">
          <div>
            <h3>Sections</h3>
            <p className="workspace-reorder-hint">Drag to reorder</p>
          </div>
          <PressButton
            type="button"
            className="btn btn--ghost btn--sm"
            disabled={!!busy || draft.sections.length >= 30}
            onClick={onAdd}
            aria-label="Add section"
          >
            +
          </PressButton>
        </div>
        <SelectionRail
          ref={outline}
          className="workspace-section-list"
          dragAxis="none"
          role="group"
          aria-label="Agreement sections"
        >
          {draft.sections.map((item, i) => (
            <PressButton
              key={i}
              type="button"
              className={`workspace-section-link${activeIndex === i ? ' workspace-section-link--active' : ''}${dragIndex === i ? ' workspace-section-link--dragging' : ''}${dropIndex === i && dragIndex !== i ? ' workspace-section-link--drop' : ''}`}
              draggable={!busy}
              onDragStart={e => {
                setDragIndex(i)
                e.dataTransfer.effectAllowed = 'move'
                e.dataTransfer.setData('application/x-plainsight-section', String(i))
              }}
              onDragOver={e => {
                if (dragIndex !== null && !busy) {
                  e.preventDefault()
                  e.dataTransfer.dropEffect = 'move'
                  setDropIndex(i)
                }
              }}
              onDrop={e => {
                e.preventDefault()
                if (dragIndex !== null) onMove(dragIndex, i)
                endDrag()
              }}
              onDragEnd={endDrag}
              aria-pressed={activeIndex === i}
              onClick={() => onSelect(i)}
            >
              <span>{String(i + 1).padStart(2, '0')}</span>
              <span className="workspace-section-link__text">
                <strong>{sectionTitle(item.heading, i) || 'Untitled section'}</strong>
                {blanksIn(item.body) > 0 && (
                  <small className="workspace-section-blanks">
                    {blanksIn(item.body)} {blanksIn(item.body) === 1 ? 'blank' : 'blanks'} to fill
                  </small>
                )}
              </span>
              <span className="workspace-drag-handle" aria-hidden="true" title="Drag to reorder">
                ⠿
              </span>
            </PressButton>
          ))}
        </SelectionRail>
        <label className="label workspace-mobile-label" htmlFor="workspace-section-select">
          Jump to section
        </label>
        <select
          className="input workspace-section-select"
          id="workspace-section-select"
          value={activeIndex}
          onChange={e => onSelect(Number(e.target.value))}
        >
          {draft.sections.map((item, i) => (
            <option key={i} value={i}>
              {i + 1}. {sectionTitle(item.heading, i) || 'Untitled section'}
            </option>
          ))}
        </select>
      </aside>
      <fieldset className="agreement-card agreement-editor workspace-section-editor" disabled={!!busy}>
        <div className="workspace-title-field">
          <label className="label" htmlFor="draft-title">
            Agreement title
          </label>
          <input
            id="draft-title"
            className="input"
            maxLength={200}
            value={draft.title}
            onChange={e => onTitleChange(e.target.value)}
          />
        </div>
        {section && (
          <div className="workspace-current-section">
            <div className="agreement-section__head">
              <label htmlFor={`section-${activeIndex}`}>
                Section {activeIndex + 1} of {draft.sections.length}
              </label>
              <PressButton
                type="button"
                className="btn btn--danger-ghost btn--sm"
                disabled={draft.sections.length <= 1}
                onClick={onRemove}
              >
                Remove section
              </PressButton>
            </div>
            <input
              id={`section-${activeIndex}`}
              aria-label={`Section ${activeIndex + 1} heading`}
              className="input workspace-heading-input"
              maxLength={150}
              value={section.heading}
              onChange={e => onSectionChange('heading', e.target.value)}
            />
            <div className="workspace-order-controls" role="group" aria-label="Reorder current section">
              <label htmlFor="workspace-section-position">Position</label>
              <select
                id="workspace-section-position"
                className="input"
                value={activeIndex}
                onChange={e => onMove(activeIndex, Number(e.target.value))}
              >
                {draft.sections.map((_, i) => (
                  <option key={i} value={i}>
                    {i + 1} of {draft.sections.length}
                  </option>
                ))}
              </select>
              <PressButton
                type="button"
                className="btn btn--ghost btn--sm"
                disabled={activeIndex === 0}
                onClick={() => onMove(activeIndex, activeIndex - 1)}
                aria-label="Move section up"
                title="Move section up"
              >
                ↑
              </PressButton>
              <PressButton
                type="button"
                className="btn btn--ghost btn--sm"
                disabled={activeIndex === draft.sections.length - 1}
                onClick={() => onMove(activeIndex, activeIndex + 1)}
                aria-label="Move section down"
                title="Move section down"
              >
                ↓
              </PressButton>
            </div>
            <label className="label workspace-body-label" htmlFor="workspace-section-body">
              Section wording
            </label>
            <textarea
              id="workspace-section-body"
              aria-label={`Section ${activeIndex + 1} text`}
              className="input"
              rows={8}
              maxLength={5000}
              value={section.body}
              onChange={e => onSectionChange('body', e.target.value)}
            />
            <div className="workspace-section-footer">
              <PressButton
                type="button"
                className="btn btn--ghost btn--sm"
                disabled={activeIndex === 0}
                onClick={() => onSelect(i => Math.max(0, i - 1))}
              >
                ← Previous
              </PressButton>
              <span>
                {activeIndex + 1} / {draft.sections.length}
              </span>
              <PressButton
                type="button"
                className="btn btn--ghost btn--sm"
                disabled={activeIndex >= draft.sections.length - 1}
                onClick={() => onSelect(i => Math.min(draft.sections.length - 1, i + 1))}
              >
                Next →
              </PressButton>
            </div>
          </div>
        )}
      </fieldset>
    </div>
  )
}
