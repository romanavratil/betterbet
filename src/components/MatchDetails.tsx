import { useEffect, useMemo, useState } from "react";

type MatchDetailsProps = {
  league: string;
  date: string;
  homeTeam: string;
  awayTeam: string;
  defaultLeague: string;
  className?: string;
  teamOptions?: string[];
  validationMessage?: string;
  onTeamSelect?: (side: "home" | "away", value: string) => void;
  onLeagueChange: (value: string) => void;
  onDateChange: (value: string) => void;
  onHomeTeamChange: (value: string) => void;
  onAwayTeamChange: (value: string) => void;
  onGenerate: () => void;
  isLoading: boolean;
  canGenerate: boolean;
  onBack?: () => void;
};

const MatchDetails = ({
  league,
  date,
  homeTeam,
  awayTeam,
  defaultLeague,
  className,
  teamOptions,
  validationMessage,
  onTeamSelect,
  onLeagueChange,
  onDateChange,
  onHomeTeamChange,
  onAwayTeamChange,
  onGenerate,
  isLoading,
  canGenerate,
  onBack,
}: MatchDetailsProps) => {
  const [homeQuery, setHomeQuery] = useState(homeTeam);
  const [awayQuery, setAwayQuery] = useState(awayTeam);
  const [homeOpen, setHomeOpen] = useState(false);
  const [awayOpen, setAwayOpen] = useState(false);

  useEffect(() => {
    setHomeQuery(homeTeam);
  }, [homeTeam]);

  useEffect(() => {
    setAwayQuery(awayTeam);
  }, [awayTeam]);

  const filteredHome = useMemo(() => {
    if (!teamOptions?.length) {
      return [];
    }
    const query = homeQuery.trim().toLowerCase();
    return teamOptions.filter(
      (team) => typeof team === "string" && team.toLowerCase().includes(query)
    );
  }, [homeQuery, teamOptions]);

  const filteredAway = useMemo(() => {
    if (!teamOptions?.length) {
      return [];
    }
    const query = awayQuery.trim().toLowerCase();
    return teamOptions.filter(
      (team) => typeof team === "string" && team.toLowerCase().includes(query)
    );
  }, [awayQuery, teamOptions]);

  const selectTeam = (side: "home" | "away", value: string) => {
    if (!value) {
      return;
    }
    if (onTeamSelect) {
      onTeamSelect(side, value);
    } else if (side === "home") {
      onHomeTeamChange(value);
    } else {
      onAwayTeamChange(value);
    }
    if (side === "home") {
      setHomeQuery(value);
      setHomeOpen(false);
    } else {
      setAwayQuery(value);
      setAwayOpen(false);
    }
  };

  const handleHomeBlur = () => {
    setHomeOpen(false);
    if (homeTeam) {
      setHomeQuery(homeTeam);
    }
  };

  const handleAwayBlur = () => {
    setAwayOpen(false);
    if (awayTeam) {
      setAwayQuery(awayTeam);
    }
  };

  return (
    <section className={`builder ${className ?? ""}`.trim()}>
      <div className="panel form-panel">
        <div className="panel-header panel-top">
          <div>
            <h3>Detaily zápasu</h3>
            <p>Vyplňte duel a ligu. Poté vygenerujte prompt pro analýzu.</p>
          </div>
          {onBack ? (
            <button type="button" className="ghost" onClick={onBack}>
              Zpět
            </button>
          ) : null}
        </div>
        <div className="field-row">
          <label className="field">
            <span>Liga</span>
            <input
              type="text"
              value={league}
              onChange={(event) => onLeagueChange(event.target.value)}
              placeholder={defaultLeague}
            />
          </label>
          <label className="field">
            <span>Datum zápasu</span>
            <input
              type="date"
              value={date}
              onChange={(event) => onDateChange(event.target.value)}
            />
          </label>
        </div>
        <div className="matchup-line">
          <label className="field field-inline">
            <span>Domácí tým</span>
            <div className="combo">
              <input
                type="text"
                value={homeQuery}
                onChange={(event) => {
                  setHomeQuery(event.target.value);
                  if (!event.target.value) {
                    onHomeTeamChange("");
                  }
                  setHomeOpen(true);
                }}
                placeholder="Edmonton Oilers"
                onFocus={() => setHomeOpen(true)}
                onBlur={handleHomeBlur}
                autoComplete="off"
              />
              {homeOpen && homeQuery.trim().length > 0 && filteredHome.length ? (
                <div className="combo-list">
                  {filteredHome.map((team) => (
                    <button
                      key={`home-${team}`}
                      type="button"
                      className="combo-item"
                      onMouseDown={(event) => {
                        event.preventDefault();
                        selectTeam("home", team);
                      }}
                    >
                      {team}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </label>
          <span className="matchup-divider">:</span>
          <label className="field field-inline">
            <span>Hosté</span>
            <div className="combo">
              <input
                type="text"
                value={awayQuery}
                onChange={(event) => {
                  setAwayQuery(event.target.value);
                  if (!event.target.value) {
                    onAwayTeamChange("");
                  }
                  setAwayOpen(true);
                }}
                placeholder="Toronto Maple Leafs"
                onFocus={() => setAwayOpen(true)}
                onBlur={handleAwayBlur}
                autoComplete="off"
              />
              {awayOpen && awayQuery.trim().length > 0 && filteredAway.length ? (
                <div className="combo-list">
                  {filteredAway.map((team) => (
                    <button
                      key={`away-${team}`}
                      type="button"
                      className="combo-item"
                      onMouseDown={(event) => {
                        event.preventDefault();
                        selectTeam("away", team);
                      }}
                    >
                      {team}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </label>
        </div>
        {validationMessage ? <p className="field-error">{validationMessage}</p> : null}
        <button
          type="button"
          className="primary"
          onClick={onGenerate}
          disabled={!canGenerate || isLoading}
        >
          {isLoading ? "Generuji analýzu..." : "Vygenerovat analýzu + tipy"}
        </button>
      </div>
    </section>
  );
};

export default MatchDetails;
