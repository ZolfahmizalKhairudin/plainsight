import { PressLink } from '../../components/PressButton'

/** Shown when History has nothing to list for the current filter or search. */
export default function HistoryEmpty({ query, filter, hasErrors }) {
  return (
    <div className="empty-state card">
      <h3>
        {query
          ? 'No matching items'
          : hasErrors
            ? 'No items to show'
            : filter === 'drafts'
              ? 'No saved agreement drafts yet'
              : filter === 'analyses'
                ? 'No analyses yet'
                : 'Your history is empty'}
      </h3>
      <p>
        {query
          ? 'Try another title or history filter.'
          : filter === 'drafts'
            ? 'Use Save draft in Create agreement to add a draft to History.'
            : 'Analyse a document or save an agreement draft to find it here.'}
      </p>
      {!query && (
        <PressLink to={filter === 'analyses' ? '/analyse' : '/agreements'} className="btn btn--primary">
          {filter === 'analyses' ? 'Analyse a document' : 'Create an agreement'}
        </PressLink>
      )}
    </div>
  )
}
