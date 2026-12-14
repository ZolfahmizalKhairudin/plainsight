import { Link } from 'react-router-dom'
import PageIntro from '../../components/PageIntro'
import './LegalPage.css'

// A plain reading page for the privacy policy and terms of use.
export default function LegalPage({ title, updated, intro, sections, other }) {
  return (
    <div className="page-container page-container--narrow legal-page">
      <PageIntro title={title} description={intro} />
      <p className="legal-page__updated">Last updated {updated}</p>
      {sections.map(([heading, body]) => (
        <section key={heading} className="legal-page__section">
          <h2>{heading}</h2>
          {body}
        </section>
      ))}
      <p className="legal-page__other">
        See also: <Link to={other.to}>{other.label}</Link>
      </p>
    </div>
  )
}
