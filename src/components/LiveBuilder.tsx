import { type Sport } from './types'

type LiveBuilderProps = {
  sport: Sport
  league: string
  homeTeam: string
  awayTeam: string
}

const LiveBuilder = ({ sport, league, homeTeam, awayTeam }: LiveBuilderProps) => (
  <div className="hero-card">
    <div>
      <p className="hero-label">Živý prompt</p>
      <p className="hero-value">{sport.name}</p>
    </div>
    <div>
      <p className="hero-label">Duel</p>
      <p className="hero-value">
        {homeTeam.trim() || 'Home'} vs {awayTeam.trim() || 'Away'}
      </p>
    </div>
    <div>
      <p className="hero-label">Liga</p>
      <p className="hero-value">{league.trim() || sport.defaultLeague}</p>
    </div>
  </div>
)

export default LiveBuilder
