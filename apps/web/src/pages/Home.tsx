import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Icon } from '../Icon'

// Landing page, design DS-002 variant B ("two doors"): docs/design/mocks/DS-002.landing-b.html
export function Home() {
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
          Quiz nights for bars and events
        </span>
        <h1 className="hero-title">
          Quiz night,
          <br />
          run from your phone.
        </h1>
        <p className="hero-sub">Players join with a code. The host runs the game. Everyone sees the leaderboard live.</p>
      </section>

      <section className="doors" aria-label="Choose what you want to do">
        <form className="card card-raised door" onSubmit={join}>
          <span className="eyebrow">I'm playing</span>
          <h2>Join a game</h2>
          <div className="field">
            <label htmlFor="game-code">Game code</label>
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
            <label htmlFor="player-name">Your name</label>
            <input
              id="player-name"
              className="input"
              placeholder="Your name"
              autoComplete="nickname"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <button className="btn btn-primary btn-lg" type="submit">
            Join game <Icon name="arrow" />
          </button>
        </form>

        <div className="card door">
          <span className="eyebrow">I'm hosting</span>
          <h2>Run a game</h2>
          <ul className="checks">
            <li>
              <Icon name="host" />
              Build a quiz with rounds, time and points
            </li>
            <li>
              <Icon name="screen" />
              Show questions and the leaderboard on the projector
            </li>
            <li>
              <Icon name="qr" />
              Players join by code or QR, no account needed
            </li>
          </ul>
          <div className="actions">
            <Link className="btn btn-secondary btn-lg" to="/register">
              Create account
            </Link>
            <Link className="btn btn-ghost btn-lg" to="/login">
              Log in
            </Link>
          </div>
        </div>
      </section>

      <ol className="steps" aria-label="How it works">
        <li className="step">
          <span className="n">01</span>
          <b>Host starts a game</b>
          <span className="muted">Pick a quiz and get a code and a QR for the venue.</span>
        </li>
        <li className="step">
          <span className="n">02</span>
          <b>Players join</b>
          <span className="muted">Scan or type the code, choose a name, wait in the lobby.</span>
        </li>
        <li className="step">
          <span className="n">03</span>
          <b>Answer fast, win</b>
          <span className="muted">Faster answers score more, even on a weak connection.</span>
        </li>
      </ol>

      <footer className="footer">
        <span>PingPint</span>
        <span>Română · English</span>
      </footer>
    </>
  )
}
