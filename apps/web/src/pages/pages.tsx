import { Link, useParams } from 'react-router'
import { useI18n } from '../i18n/context'

// Placeholder pages: a heading and a line on what the page is for, from docs/REQUIREMENTS.md.
// Real screens are designed and confirmed first (docs/design/DESIGN.md).

export function PlayerGame() {
  const { t } = useI18n()
  const { code } = useParams()
  return (
    <div className="plain">
      <h1>{t.pages.player}</h1>
      <p>{t.placeholder.gameCode(code!)}</p>
      <p>{t.placeholder.player}</p>
    </div>
  )
}

export function HostDashboard() {
  const { t } = useI18n()
  return (
    <div className="plain">
      <h1>{t.pages.host}</h1>
      <p>{t.placeholder.host}</p>
    </div>
  )
}

export function QuizEditor() {
  const { t } = useI18n()
  const { id } = useParams()
  return (
    <div className="plain">
      <h1>{t.pages.quiz}</h1>
      <p>{t.placeholder.quiz(id!)}</p>
      <p>{t.placeholder.quizText}</p>
    </div>
  )
}

export function HostGameControl() {
  const { t } = useI18n()
  const { id } = useParams()
  return (
    <div className="plain">
      <h1>{t.pages.game}</h1>
      <p>{t.placeholder.game(id!)}</p>
      <p>{t.placeholder.gameText}</p>
    </div>
  )
}

export function ProjectionScreen() {
  const { t } = useI18n()
  const { code } = useParams()
  return (
    <div className="plain">
      <h1>{t.pages.display}</h1>
      <p>{t.placeholder.gameCode(code!)}</p>
      <p>{t.placeholder.display}</p>
    </div>
  )
}

export function EventResults() {
  const { t } = useI18n()
  const { id } = useParams()
  return (
    <div className="plain">
      <h1>{t.pages.event}</h1>
      <p>{t.placeholder.event(id!)}</p>
      <p>{t.placeholder.eventText}</p>
    </div>
  )
}

export function Admin() {
  const { t } = useI18n()
  return (
    <div className="plain">
      <h1>{t.pages.admin}</h1>
      <p>{t.placeholder.admin}</p>
    </div>
  )
}

export function NotFound() {
  const { t } = useI18n()
  return (
    <div className="plain">
      <h1>{t.placeholder.notFound}</h1>
      <p>
        <Link to="/">{t.placeholder.goHome}</Link>
      </p>
    </div>
  )
}
