import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useI18n } from '../i18n/context'
import { Icon } from '../Icon'

// Landing page, design DS-002 variant B ("two doors"): docs/design/mocks/DS-002.landing-b.html
export function Home() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')

  function join(e: FormEvent) {
    e.preventDefault()
    const gameCode = code.trim().toUpperCase()
    if (!gameCode || !name.trim()) return
    // The name is not sent anywhere yet: joining a game is not built (state machine comes first).
    navigate(`/play/${encodeURIComponent(gameCode)}`)
  }

  return (
    <>
      <div className="glow" />
      <section className="hero">
        <span className="badge badge-accent" style={{ justifySelf: 'start' }}>
          <span className="dot" />
          {t.home.badge}
        </span>
        <h1 className="hero-title">
          {t.home.title1}
          <br />
          {t.home.title2}
        </h1>
        <p className="hero-sub">{t.home.sub}</p>
      </section>

      <section className="doors" aria-label={t.home.choose}>
        <form className="card card-raised door" onSubmit={join}>
          <span className="eyebrow">{t.home.playing}</span>
          <h2>{t.home.join}</h2>
          <div className="field">
            <label htmlFor="game-code">{t.home.code}</label>
            <input
              id="game-code"
              className="input input-code"
              placeholder="ABC123"
              maxLength={6}
              autoComplete="off"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="player-name">{t.home.name}</label>
            <input
              id="player-name"
              className="input"
              placeholder={t.home.name}
              autoComplete="nickname"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <button className="btn btn-primary btn-lg" type="submit">
            {t.home.joinButton} <Icon name="arrow" />
          </button>
        </form>

        <div className="card door">
          <span className="eyebrow">{t.home.hosting}</span>
          <h2>{t.home.run}</h2>
          <ul className="checks">
            <li>
              <Icon name="host" />
              {t.home.checks.build}
            </li>
            <li>
              <Icon name="screen" />
              {t.home.checks.screen}
            </li>
            <li>
              <Icon name="qr" />
              {t.home.checks.qr}
            </li>
          </ul>
          <div className="actions">
            <Link className="btn btn-secondary btn-lg" to="/register">
              {t.pages.register}
            </Link>
            <Link className="btn btn-ghost btn-lg" to="/login">
              {t.pages.login}
            </Link>
          </div>
        </div>
      </section>

      <ol className="steps" aria-label={t.home.how}>
        {t.home.steps.map(([title, text], i) => (
          <li key={i} className="step">
            <span className="n">0{i + 1}</span>
            <b>{title}</b>
            <span className="muted">{text}</span>
          </li>
        ))}
      </ol>

      <footer className="footer">
        <span>PingPint</span>
        <span>Română · English</span>
      </footer>
    </>
  )
}
