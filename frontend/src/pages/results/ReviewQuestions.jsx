import PressButton from '../../components/PressButton'

/** Concerns that depend on context; listed separately because they do not affect the score. */
export default function ReviewQuestions({ questions, onOpenSource }) {
  return (
    <section className="card review-questions">
      <h2>Questions to clarify</h2>
      <p>These concerns depend on context or could not be established clearly. They do not affect the score.</p>
      {questions.map(question => (
        <article key={question.id}>
          <h3>{question.title}</h3>
          <blockquote>{question.text}</blockquote>
          <p>{question.verification}</p>
          <PressButton className="btn btn--ghost btn--sm" onClick={() => onOpenSource(question)}>
            Show original wording
          </PressButton>
        </article>
      ))}
    </section>
  )
}
