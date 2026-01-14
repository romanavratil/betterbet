import { useMemo, useState } from "react";
import "./App.css";
import LiveBuilder from "./components/LiveBuilder";
import MatchDetails from "./components/MatchDetails";
import OutputPanel from "./components/OutputPanel";
import SportPicker from "./components/SportPicker";
import { type Sport } from "./components/types";

type Step = "pick" | "details" | "output";

type AnalysisSection = {
  title: string;
  content: string;
};

const sports: Sport[] = [
  {
    id: "ice-hockey",
    name: "Lední hokej",
    promptName: "lední hokej",
    short: "IH",
    icon: "🏒",
    accent: "#2dd4bf",
    tagline: "Rychlé tempo, přesilovky a práce v brankovišti",
    defaultLeague: "NHL",
  },
];

const fallbackTeams = [
  "Anaheim Ducks",
  "Arizona Coyotes",
  "Boston Bruins",
  "Buffalo Sabres",
  "Calgary Flames",
  "Carolina Hurricanes",
  "Chicago Blackhawks",
  "Colorado Avalanche",
  "Columbus Blue Jackets",
  "Dallas Stars",
  "Detroit Red Wings",
  "Edmonton Oilers",
  "Florida Panthers",
  "Los Angeles Kings",
  "Minnesota Wild",
  "Montreal Canadiens",
  "Nashville Predators",
  "New Jersey Devils",
  "New York Islanders",
  "New York Rangers",
  "Ottawa Senators",
  "Philadelphia Flyers",
  "Pittsburgh Penguins",
  "San Jose Sharks",
  "Seattle Kraken",
  "St. Louis Blues",
  "Tampa Bay Lightning",
  "Toronto Maple Leafs",
  "Vancouver Canucks",
  "Vegas Golden Knights",
  "Washington Capitals",
  "Winnipeg Jets",
];

const buildPrompt = (
  league: string,
  homeTeam: string,
  awayTeam: string,
  date: string
) => {
  const safeLeague = league.trim() || "NHL";
  const safeHome = homeTeam.trim() || "Domácí tým";
  const safeAway = awayTeam.trim() || "Hosté";
  const safeDate = date.trim() || "TBD";

  return `Jsi profesionální analytik ledního hokeje, statistik a stratég sázek.
Použij co nejnovější informace z webu (Google grounding) a necoumej data.

DETaily ZÁPASU:
- Liga: ${safeLeague}
- Domácí tým: ${safeHome}
- Hosté: ${safeAway}
- Datum: ${safeDate}

POŽADAVKY NA ANALÝZU (použij přesně tyto nadpisy):

## CO HRÁT V TOMTO ZÁPASE
- Přesně 3 doporučené tipy
- Ke každému tipus krátké zdůvodnění
- Uveď pravděpodobnost (0-100 %)

## FORMA A VÝKON TÝMŮ
- Posledních 5-10 zápasů obou týmů
- Rozdělení doma/venku
- Góly vstřelené vs inkasované
- Střelecké metriky (pokud dostupné)
- Speciální formace (PP/PK %)

## VZÁJEMNÉ ZÁPASY (H2H)
- Posledních 5-10 utkání
- Průměrný počet gólů
- Dominance doma/venku
- Opakující se vzorce

## SESTAVY A VLIV HRÁČŮ
- Klíčoví útočníci a obránci
- Brankáři:
  - Očekávaný startér
  - Aktuální úspěšnost zákroků
  - Góly na zápas
  - Únava / back-to-back
- Zranění a absence

## KONTEXT A MOTIVACE
- Boj o play-off, rivalita
- Výhoda odpočinku
- Cestování
- Styl trenéra

## PŘEDPOVĚĎ PRŮBĚHU ZÁPASU
- Tempo zápasu
- Časování gólů
- Pravděpodobný první gól
- Riziko gólu do prázdné branky

## ANALÝZA TRHŮ
- Bez konkrétních kurzů
- Jasné „Low / Medium / High“ confidence

## SHRNUTÍ TIPŮ
- 1-3 nejbezpečnější tipy
- Jeden value tip
- Čemu se vyhnout

## TIP NA VÝSLEDEK
- Přesný tip výsledku
- Pravděpodobnostní odhad

VÝSTUP:
- Krátké věty, odrážky, jasné sekce
- Nezaručuj výhry
- Pokud něco nelze ověřit, řekni "Data nejsou dostupná"`
};

function App() {
  const [selectedSportId, setSelectedSportId] = useState<string | null>(null);
  const [step, setStep] = useState<Step>("pick");
  const [league, setLeague] = useState("");
  const [homeTeam, setHomeTeam] = useState("");
  const [awayTeam, setAwayTeam] = useState("");
  const [date, setDate] = useState("");
  const [analysisSections, setAnalysisSections] = useState<
    AnalysisSection[]
  >([]);

  const selectedSport = useMemo(
    () => sports.find((sport) => sport.id === selectedSportId) ?? null,
    [selectedSportId]
  );

  const normalizeTeam = (value: string) =>
    value.toLowerCase().replace(/[^a-z]/g, "");

  const matchupError =
    homeTeam.trim() && awayTeam.trim() && normalizeTeam(homeTeam) === normalizeTeam(awayTeam)
      ? "Domácí a hosté nemohou být stejný tým."
      : "";

  const canGenerate =
    homeTeam.trim().length > 0 && awayTeam.trim().length > 0 && !matchupError;

  const handleSportChange = (sport: Sport) => {
    setSelectedSportId(sport.id);
    setLeague((current) => {
      const trimmed = current.trim();
      if (!trimmed || (selectedSport && trimmed === selectedSport.defaultLeague)) {
        return sport.defaultLeague;
      }
      return current;
    });
    setStep("details");
  };

  const handleGenerate = () => {
    const prompt = buildPrompt(league, homeTeam, awayTeam, date);
    setAnalysisSections([
      {
        title: "Prompt pro Gemini",
        content: prompt,
      },
    ]);
    setStep("output");
  };

  const teamOptions = fallbackTeams;

  return (
    <div className={`app step-${step}`}>
      {step === "pick" ? <div className="sport-splash">🏒</div> : null}
      <header className="hero">
        <div className="brand">
          <div className="brand-mark">BB</div>
          <div>
            <p className="kicker">BetterBet</p>
            <h1>Betting Support Studio</h1>
            <p className="subtitle">
              Začněte výběrem sportu, zadejte duel a vygenerujte připravenou
              analýzu.
            </p>
          </div>
        </div>
        {step === "pick" ? (
          <div className="hero-card">
            <p className="hero-label">Začněte</p>
            <p className="hero-value">Vyberte sport pro zahájení analýzy.</p>
          </div>
        ) : null}
      </header>

      <main className="screen">
        {step === "pick" ? (
          <SportPicker
            sportsList={sports}
            selectedSportId={selectedSportId}
            onSelect={handleSportChange}
          />
        ) : null}

        {step === "details" && selectedSport ? (
          <MatchDetails
            league={league}
            date={date}
            homeTeam={homeTeam}
            awayTeam={awayTeam}
            defaultLeague={selectedSport.defaultLeague}
            className="full-screen"
            onLeagueChange={setLeague}
            onDateChange={setDate}
            onHomeTeamChange={setHomeTeam}
            onAwayTeamChange={setAwayTeam}
            onGenerate={handleGenerate}
            isLoading={false}
            canGenerate={canGenerate}
            onBack={() => setStep("pick")}
            teamOptions={teamOptions}
            validationMessage={matchupError}
            onTeamSelect={(side, value) => {
              if (side === "home") {
                setHomeTeam(value);
              } else {
                setAwayTeam(value);
              }
            }}
          />
        ) : null}

        {step === "output" ? (
          <OutputPanel
            isLoading={false}
            sections={analysisSections}
            league={league}
            date={date}
            homeTeam={homeTeam}
            awayTeam={awayTeam}
            onBack={() => setStep("details")}
          />
        ) : null}
      </main>

      {selectedSport && step === "details" ? (
        <footer className="live-footer">
          <LiveBuilder
            sport={selectedSport}
            league={league}
            homeTeam={homeTeam}
            awayTeam={awayTeam}
          />
        </footer>
      ) : null}
    </div>
  );
}

export default App;
