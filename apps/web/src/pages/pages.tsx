import { Link, useParams } from 'react-router'

// Placeholder pages: a heading and a line on what the page is for, from docs/REQUIREMENTS.md.
// Real screens are designed and confirmed first (docs/design/DESIGN.md).

export function Home() {
  return (
    <>
      <h1>Home</h1>
      <p>Enter a game code and a name to join a game.</p>
    </>
  )
}

export function PlayerGame() {
  const { code } = useParams()
  return (
    <>
      <h1>Player game</h1>
      <p>Game code: {code}</p>
      <p>The question, the answer buttons, the result and your position appear here.</p>
    </>
  )
}

export function Login() {
  return (
    <>
      <h1>Log in</h1>
      <p>Log in to create and host games.</p>
    </>
  )
}

export function Register() {
  return (
    <>
      <h1>Create account</h1>
      <p>Anyone can create an account and host a game.</p>
    </>
  )
}

export function HostDashboard() {
  return (
    <>
      <h1>Host dashboard</h1>
      <p>Your quizzes and your past events.</p>
    </>
  )
}

export function QuizEditor() {
  const { id } = useParams()
  return (
    <>
      <h1>Quiz editor</h1>
      <p>Quiz: {id}</p>
      <p>Rounds, questions, time, points and CSV import.</p>
    </>
  )
}

export function HostGameControl() {
  const { id } = useParams()
  return (
    <>
      <h1>Host game control</h1>
      <p>Game: {id}</p>
      <p>The game code and QR, starting and controlling the questions, and how many players answered.</p>
    </>
  )
}

export function ProjectionScreen() {
  const { code } = useParams()
  return (
    <>
      <h1>Projection screen</h1>
      <p>Game code: {code}</p>
      <p>The question, the correct answer and the live leaderboard for the projector.</p>
    </>
  )
}

export function EventResults() {
  const { id } = useParams()
  return (
    <>
      <h1>Event results</h1>
      <p>Event: {id}</p>
      <p>Final results, event history and statistics per question.</p>
    </>
  )
}

export function Admin() {
  return (
    <>
      <h1>Admin</h1>
      <p>Administration of the platform.</p>
    </>
  )
}

export function NotFound() {
  return (
    <>
      <h1>Page not found</h1>
      <p>
        <Link to="/">Go to the home page</Link>
      </p>
    </>
  )
}
