import { type CSSProperties } from 'react'
import { type Sport } from './types'

type SportPickerProps = {
  sportsList: Sport[]
  selectedSportId: string | null
  onSelect: (sport: Sport) => void
}

const SportPicker = ({ sportsList, selectedSportId, onSelect }: SportPickerProps) => (
  <section className="sports-section">
    <div className="section-heading">
      <h2>Vyberte sport</h2>
      <p>Kliknutím nastavíte analýzu a výchozí hodnoty.</p>
    </div>
    <div className="sports-grid">
      {sportsList.map((sport) => {
        const isActive = sport.id === selectedSportId
        return (
          <button
            key={sport.id}
            type="button"
            className={`sport-card ${isActive ? 'active' : ''}`}
            style={{ '--accent': sport.accent } as CSSProperties}
            onClick={() => onSelect(sport)}
          >
            <span className="sport-icon">{sport.icon}</span>
            <span className="sport-name">{sport.name}</span>
            <span className="sport-tagline">{sport.tagline}</span>
          </button>
        )
      })}
    </div>
  </section>
)

export default SportPicker
