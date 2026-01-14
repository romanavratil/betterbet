import 'dotenv/config'
import express from 'express'
import OpenAI from 'openai'
import crypto from 'crypto'

const app = express()
const port = process.env.PORT ? Number(process.env.PORT) : 5174
const sportsBase = 'https://api.sportsdata.io/v3/nhl/scores/json'

app.use(express.json({ limit: '1mb' }))

const cache = new Map()

const getCached = (key) => {
  const entry = cache.get(key)
  if (!entry) {
    return null
  }
  if (Date.now() > entry.expiresAt) {
    cache.delete(key)
    return null
  }
  return entry.value
}

const setCached = (key, value, ttlMs) => {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs })
}

const normalize = (value) =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z]/g, '')

const fetchJson = async (url) => {
  const response = await fetch(url, {
    headers: {
      'Ocp-Apim-Subscription-Key': process.env.SPORTSDATA_API_KEY,
    },
  })
  if (!response.ok) {
    const body = await response.text().catch(() => '')
    const snippet = body ? body.slice(0, 200) : 'no-body'
    throw new Error(`sportsdata_request_failed:${response.status}:${url}:${snippet}`)
  }
  return response.json()
}

const getTeams = async () => {
  const cached = getCached('teams')
  if (cached) {
    return cached
  }
  const teams = await fetchJson(`${sportsBase}/Teams`)
  setCached('teams', teams, 24 * 60 * 60 * 1000)
  return teams
}

const getCurrentSeason = async () => {
  const cached = getCached('currentSeason')
  if (cached) {
    return cached
  }
  try {
    const season = await fetchJson(`${sportsBase}/CurrentSeason`)
    const payload = {
      key: season?.ApiSeason || season?.Season || null,
      info: season,
    }
    setCached('currentSeason', payload, 6 * 60 * 60 * 1000)
    return payload
  } catch (error) {
    return null
  }
}

const getSeasonGames = async (seasonKey) => {
  const key = `games-${seasonKey}`
  const cached = getCached(key)
  if (cached) {
    return cached
  }
  if (!seasonKey) {
    return []
  }
  let games = []
  try {
    games = await fetchJson(`${sportsBase}/Games/${seasonKey}`)
  } catch (error) {
    games = await fetchJson(`${sportsBase}/GamesBySeason/${seasonKey}`)
  }
  setCached(key, games, 30 * 60 * 1000)
  return games
}

const getStandings = async (seasonKey) => {
  const key = `standings-${seasonKey}`
  const cached = getCached(key)
  if (cached) {
    return cached
  }
  if (!seasonKey) {
    return []
  }
  const standings = await fetchJson(`${sportsBase}/Standings/${seasonKey}`)
  setCached(key, standings, 30 * 60 * 1000)
  return standings
}

const getInjuries = async () => {
  const cached = getCached('injuries')
  if (cached) {
    return cached
  }
  const injuries = await fetchJson(`${sportsBase}/Injuries`)
  setCached('injuries', injuries, 30 * 60 * 1000)
  return injuries
}

const findTeam = (teams, name) => {
  const target = normalize(name)
  if (!target) {
    return null
  }
  const scored = teams.map((team) => {
    const candidates = [
      team?.Key,
      team?.City,
      team?.Name,
      team?.TeamName,
      team?.FullName,
      `${team?.City ?? ''} ${team?.Name ?? ''}`.trim(),
    ]
      .filter(Boolean)
      .map(normalize)
    const exact = candidates.find((candidate) => candidate === target)
    if (exact) {
      return { team, score: 100 }
    }
    const partial = candidates.find((candidate) => candidate.includes(target) || target.includes(candidate))
    if (partial) {
      return { team, score: 75 }
    }
    return { team, score: 0 }
  })
  scored.sort((a, b) => b.score - a.score)
  return scored[0]?.score ? scored[0].team : null
}

const formatDate = (date) => {
  const value = new Date(date)
  if (Number.isNaN(value.getTime())) {
    return null
  }
  return value.toISOString().slice(0, 10)
}

const buildMatchupBrief = async ({ homeTeam, awayTeam, date, league }) => {
  const season = await getCurrentSeason()
  const seasonKey = season?.key || null
  const teams = await getTeams()
  const home = findTeam(teams, homeTeam)
  const away = findTeam(teams, awayTeam)

  if (!home || !away) {
    return { error: 'TEAM_NOT_FOUND' }
  }

  let games = []
  let standings = []
  const missingData = []

  if (seasonKey) {
    try {
      games = await getSeasonGames(seasonKey)
    } catch (error) {
      missingData.push('games')
    }
  }

  if (!games.length) {
    games = await gatherGamesByDate([home.Key, away.Key])
    if (!games.length) {
      missingData.push('games')
    }
  }

  try {
    standings = await getStandings(seasonKey)
  } catch (error) {
    missingData.push('standings')
  }
  let injuries = []

  try {
    injuries = await getInjuries()
  } catch (error) {
    missingData.push('injuries')
  }

  const targetDate = date ? formatDate(date) : null
  const h2hGames = games.filter(
    (game) =>
      (game.HomeTeam === home.Key && game.AwayTeam === away.Key) ||
      (game.HomeTeam === away.Key && game.AwayTeam === home.Key)
  )

  const upcomingGames = games
    .filter((game) =>
      (game.HomeTeam === home.Key && game.AwayTeam === away.Key) ||
      (game.HomeTeam === away.Key && game.AwayTeam === home.Key)
    )
    .filter((game) => game.Status !== 'Final' && game.Status !== 'F')
    .sort((a, b) => new Date(a.DateTime).getTime() - new Date(b.DateTime).getTime())

  const scheduledGame = targetDate
    ? games.find(
        (game) =>
          formatDate(game.DateTime) === targetDate &&
          ((game.HomeTeam === home.Key && game.AwayTeam === away.Key) ||
            (game.HomeTeam === away.Key && game.AwayTeam === home.Key))
      )
    : upcomingGames[0] || null

  const summarizeGames = (teamKey) => {
    const played = games
      .filter(
        (game) =>
          (game.HomeTeam === teamKey || game.AwayTeam === teamKey) &&
          (game.Status === 'Final' || game.Status === 'F')
      )
      .sort((a, b) => new Date(b.DateTime).getTime() - new Date(a.DateTime).getTime())
      .slice(0, 10)

    if (!played.length) {
      return { summary: 'Data not available', stats: null, lastGameDate: null }
    }

    const valid = played.filter(
      (game) =>
        typeof game.HomeTeamScore === 'number' && typeof game.AwayTeamScore === 'number'
    )
    if (!valid.length) {
      return { summary: 'Data not available', stats: null, lastGameDate: played[0]?.DateTime ?? null }
    }

    let wins = 0
    let losses = 0
    let goalsFor = 0
    let goalsAgainst = 0
    let shotsFor = 0
    let shotsAgainst = 0
    let shotsSamples = 0

    valid.forEach((game) => {
      const isHome = game.HomeTeam === teamKey
      const scored = isHome ? game.HomeTeamScore : game.AwayTeamScore
      const conceded = isHome ? game.AwayTeamScore : game.HomeTeamScore
      if (typeof scored === 'number' && typeof conceded === 'number') {
        goalsFor += scored
        goalsAgainst += conceded
        if (scored > conceded) {
          wins += 1
        } else {
          losses += 1
        }
      }
      const shotsTeam = isHome ? game.HomeTeamShotsOnGoal : game.AwayTeamShotsOnGoal
      const shotsOpp = isHome ? game.AwayTeamShotsOnGoal : game.HomeTeamShotsOnGoal
      if (typeof shotsTeam === 'number' && typeof shotsOpp === 'number') {
        shotsFor += shotsTeam
        shotsAgainst += shotsOpp
        shotsSamples += 1
      }
    })

    const shots =
      shotsSamples > 0
        ? {
            for: Math.round(shotsFor / shotsSamples),
            against: Math.round(shotsAgainst / shotsSamples),
          }
        : null

    return {
      summary: `${wins}-${losses}`,
      stats: {
        games: valid.length,
        goalsFor: Number((goalsFor / valid.length).toFixed(2)),
        goalsAgainst: Number((goalsAgainst / valid.length).toFixed(2)),
        shots,
      },
      lastGameDate: played[0]?.DateTime ?? null,
    }
  }

  const homeForm = summarizeGames(home.Key)
  const awayForm = summarizeGames(away.Key)

  const summarizeH2H = () => {
    const played = h2hGames
      .filter((game) => game.Status === 'Final' || game.Status === 'F')
      .sort((a, b) => new Date(b.DateTime).getTime() - new Date(a.DateTime).getTime())
      .slice(0, 10)

    const valid = played.filter(
      (game) =>
        typeof game.HomeTeamScore === 'number' &&
        typeof game.AwayTeamScore === 'number' &&
        game.HomeTeamScore + game.AwayTeamScore <= 15
    )

    if (!valid.length) {
      return { summary: 'Data not available', games: 0, avgGoals: null, homeWins: 0, awayWins: 0 }
    }

    let homeWins = 0
    let awayWins = 0
    let totalGoals = 0

    valid.forEach((game) => {
      const homeScore = game.HomeTeamScore
      const awayScore = game.AwayTeamScore
      if (typeof homeScore === 'number' && typeof awayScore === 'number') {
        totalGoals += homeScore + awayScore
        const winner = homeScore > awayScore ? game.HomeTeam : game.AwayTeam
        if (winner === home.Key) {
          homeWins += 1
        } else if (winner === away.Key) {
          awayWins += 1
        }
      }
    })

    const avgGoals = Number((totalGoals / valid.length).toFixed(2))
    return {
      summary: `${homeWins}-${awayWins} (last ${valid.length})`,
      games: valid.length,
      avgGoals,
      homeWins,
      awayWins,
    }
  }

  const h2h = summarizeH2H()

  const homeStanding = standings.find((team) => team.TeamID === home.TeamID) || null
  const awayStanding = standings.find((team) => team.TeamID === away.TeamID) || null

  if (!homeStanding || !awayStanding) {
    missingData.push('standings')
  }

  const toRestDays = (lastGameDate) => {
    if (!lastGameDate) {
      return null
    }
    const diff = Date.now() - new Date(lastGameDate).getTime()
    return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)))
  }

  const brief = {
    meta: {
      league: league || 'NHL',
      generatedAt: new Date().toISOString(),
      dataSource: 'SportsDataIO',
      season: season?.info || 'unknown',
    },
    game: scheduledGame
      ? {
          gameId: scheduledGame.GameID,
          startTime: scheduledGame.DateTime,
          venue: scheduledGame.Stadium,
          home: { id: home.TeamID, name: `${home.City} ${home.Name}`.trim(), abbr: home.Key },
          away: { id: away.TeamID, name: `${away.City} ${away.Name}`.trim(), abbr: away.Key },
        }
      : {
          gameId: null,
          startTime: targetDate,
          venue: null,
          home: { id: home.TeamID, name: `${home.City} ${home.Name}`.trim(), abbr: home.Key },
          away: { id: away.TeamID, name: `${away.City} ${away.Name}`.trim(), abbr: away.Key },
        },
    standings: {
      [home.Key]: homeStanding
        ? {
            points: homeStanding.Points,
            divisionRank: homeStanding.DivisionRank,
            conferenceRank: homeStanding.ConferenceRank,
          }
        : null,
      [away.Key]: awayStanding
        ? {
            points: awayStanding.Points,
            divisionRank: awayStanding.DivisionRank,
            conferenceRank: awayStanding.ConferenceRank,
          }
        : null,
    },
    form: {
      [home.Key]: {
        last10: homeForm.summary,
        gfPerGame: homeForm.stats?.goalsFor ?? null,
        gaPerGame: homeForm.stats?.goalsAgainst ?? null,
        shotsFor: homeForm.stats?.shots?.for ?? null,
        shotsAgainst: homeForm.stats?.shots?.against ?? null,
      },
      [away.Key]: {
        last10: awayForm.summary,
        gfPerGame: awayForm.stats?.goalsFor ?? null,
        gaPerGame: awayForm.stats?.goalsAgainst ?? null,
        shotsFor: awayForm.stats?.shots?.for ?? null,
        shotsAgainst: awayForm.stats?.shots?.against ?? null,
      },
    },
    situational: {
      restDays: {
        [home.Key]: toRestDays(homeForm.lastGameDate),
        [away.Key]: toRestDays(awayForm.lastGameDate),
      },
    },
    h2h: {
      last10: {
        homeWins: h2h.homeWins,
        awayWins: h2h.awayWins,
        games: h2h.games,
        avgTotalGoals: h2h.avgGoals,
      },
    },
    injuries: {
      [home.Key]: injuries.filter((injury) => injury.Team === home.Key),
      [away.Key]: injuries.filter((injury) => injury.Team === away.Key),
    },
    missingData: Array.from(new Set(missingData)),
  }

  return { brief }
}

const gatherGamesByDate = async (teamKeys) => {
  const results = []
  const seen = new Set()
  const today = new Date()
  for (let i = 0; i < 180; i += 1) {
    const date = new Date(today)
    date.setDate(today.getDate() - i)
    const formatted = formatDate(date)
    if (!formatted) {
      continue
    }
    let games = []
    try {
      games = await fetchJson(`${sportsBase}/GamesByDate/${formatted}`)
    } catch (error) {
      continue
    }
    games.forEach((game) => {
      if (!game || !game.GameID) {
        return
      }
      if (seen.has(game.GameID)) {
        return
      }
      if (teamKeys.includes(game.HomeTeam) || teamKeys.includes(game.AwayTeam)) {
        seen.add(game.GameID)
        if (game.Status === 'Final' || game.Status === 'F') {
          results.push(game)
        }
      }
    })
    if (results.length >= 40) {
      break
    }
  }
  return results
}

const buildPrompt = (brief) => {
  return `You are a professional NHL analyst, sports statistician, and betting strategist.
Use ONLY the JSON matchup brief below. Do not invent data. If a value is missing, say "Data not available".
Return valid JSON only that matches the required schema.

Required section titles (use exactly):
- WHAT TO PLAY FOR THIS MATCH
- TEAM FORM & PERFORMANCE
- HEAD-TO-HEAD (H2H)
- LINEUPS & PLAYER IMPACT
- GAME CONTEXT & MOTIVATION
- ADVANCED GAME FLOW PREDICTION
- BETTING MARKETS ANALYSIS
- BEST BETS SUMMARY
- FINAL SCORE PREDICTION

Constraints:
- Provide exactly 3 picks in "WHAT TO PLAY FOR THIS MATCH" with probabilities (0-100%).
- Do NOT mention moneyline/total odds.
- If a section lacks data, use "Data not available" bullets.

Matchup brief JSON:
${JSON.stringify(brief, null, 2)}
`
}

const analysisSchema = {
  name: 'nhl_analysis',
  schema: {
    type: 'object',
    additionalProperties: false,
    properties: {
      summary: { type: 'string' },
      sections: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            title: { type: 'string' },
            bullets: { type: 'array', items: { type: 'string' } },
          },
          required: ['title', 'bullets'],
        },
      },
      riskFlags: { type: 'array', items: { type: 'string' } },
    },
    required: ['summary', 'sections', 'riskFlags'],
  },
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' })
})

app.get('/api/nhl/teams', async (req, res) => {
  if (!process.env.SPORTSDATA_API_KEY) {
    res.status(500).json({ error: 'SPORTSDATA_API_KEY_missing' })
    return
  }
  try {
    const teams = await getTeams()
    const payload = teams.map((team) => ({
      id: team.TeamID,
      key: team.Key,
      city: team.City,
      name: team.Name,
      fullName: team.FullName,
    }))
    res.json({ teams: payload })
  } catch (error) {
    res.status(500).json({ error: 'sportsdata_request_failed' })
  }
})

app.post('/api/analyze/nhl', async (req, res) => {
  if (!process.env.OPENAI_API_KEY) {
    res.status(500).json({ error: 'OPENAI_API_KEY_missing' })
    return
  }
  if (!process.env.SPORTSDATA_API_KEY) {
    res.status(500).json({ error: 'SPORTSDATA_API_KEY_missing' })
    return
  }

  const { homeTeam, awayTeam, date, league } = req.body ?? {}
  if (!homeTeam || !awayTeam) {
    res.status(400).json({ error: 'team_required' })
    return
  }

  try {
    const { brief, error } = await buildMatchupBrief({ homeTeam, awayTeam, date, league })
    if (error) {
      res.status(400).json({ error })
      return
    }

    if (req.query?.debug === '1') {
      res.json({ brief })
      return
    }

    const prompt = buildPrompt(brief)
    const hash = crypto.createHash('sha256').update(prompt).digest('hex')
    const cached = getCached(`analysis-${hash}`)
    if (cached) {
      res.json({ analysis: cached })
      return
    }

    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
    const response = await client.responses.create({
      model: 'gpt-4.1-mini',
      input: prompt,
      text: {
        format: {
          type: 'json_schema',
          name: analysisSchema.name,
          schema: analysisSchema.schema,
        },
      },
    })

    const text = response.output_text ?? '{}'
    const analysis = JSON.parse(text)
    setCached(`analysis-${hash}`, analysis, 12 * 60 * 60 * 1000)
    res.json({ analysis })
  } catch (error) {
    console.error('analysis_failed', error)
    if (req.query?.debug === '1') {
      res.status(500).json({ error: 'analysis_failed', detail: String(error?.message || error) })
      return
    }
    res.status(500).json({ error: 'analysis_failed' })
  }
})

app.listen(port, () => {
  console.log(`BetterBet API listening on http://localhost:${port}`)
})
