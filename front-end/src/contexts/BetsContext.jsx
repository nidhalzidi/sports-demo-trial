import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import toast from 'react-hot-toast'

const BetsContext = createContext(null)

const DEFAULT_STATS = {
  totalBets: 0,
  wins: 0,
  losses: 0,
  pending: 0,
  totalWagered: 0,
  totalWon: 0,
  netProfit: 0,
  winRate: 0,
  roi: 0,
  recentBets: []
}

const getAuthToken = () => {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem('auth_token')
}

export const useBets = () => {
  const context = useContext(BetsContext)
  if (!context) {
    throw new Error('useBets must be used within a BetsProvider')
  }
  return context
}

export const BetsProvider = ({ children }) => {
  const [stats, setStats] = useState(DEFAULT_STATS)
  const [isLoading, setIsLoading] = useState(false)
  // Bump this counter whenever a bet is placed so any mounted view can
  // re-fetch on its own if it wants to.
  const [betsVersion, setBetsVersion] = useState(0)

  const fetchStats = useCallback(async () => {
    setIsLoading(true)
    try {
      const token = getAuthToken()
      const headers = { 'Accept': 'application/json' }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const response = await fetch('/api/bets/user-stats', { headers })
      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`)
      }
      const data = await response.json()
      if (data && data.success && data.data) {
        setStats({
          totalBets: Number(data.data.totalBets) || 0,
          wins: Number(data.data.wins) || 0,
          losses: Number(data.data.losses) || 0,
          pending: Number(data.data.pending) || 0,
          totalWagered: Number(data.data.totalWagered) || 0,
          totalWon: Number(data.data.totalWon) || 0,
          netProfit: Number(data.data.netProfit) || 0,
          winRate: Number(data.data.winRate) || 0,
          roi: Number(data.data.roi) || 0,
          recentBets: Array.isArray(data.data.recentBets) ? data.data.recentBets : []
        })
      }
    } catch (error) {
      console.error('Failed to load user bet stats:', error)
      // Keep last known stats, do not spam toasts on a background refresh
    } finally {
      setIsLoading(false)
    }
  }, [])

  // Re-fetch whenever the version bumps, so multiple views stay in sync
  useEffect(() => {
    if (betsVersion > 0) {
      fetchStats()
    }
  }, [betsVersion, fetchStats])

  const refreshStats = useCallback(() => {
    setBetsVersion(v => v + 1)
  }, [])

  // Optimistically bump the local totalBets so the dashboard updates
  // instantly after the user places a bet, then re-sync with the server.
  const incrementLocalBetCount = useCallback(() => {
    setStats(prev => ({
      ...prev,
      totalBets: (Number(prev.totalBets) || 0) + 1,
      pending: (Number(prev.pending) || 0) + 1
    }))
  }, [])

  const placeBet = useCallback(async ({ gameId, sign, homeTeamGoals, awayTeamGoals }) => {
    const token = getAuthToken()
    if (!token) {
      toast.error('You must be logged in to place a bet')
      return { success: false, message: 'Not authenticated' }
    }

    try {
      const response = await fetch('/api/bets/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ [gameId]: { gameId, sign, homeTeamGoals, awayTeamGoals } })
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok || (data && data.success === false)) {
        const message = (data && data.message) || 'Failed to place bet'
        toast.error(message)
        return { success: false, message }
      }

      incrementLocalBetCount()
      // Trigger a real re-fetch in the background so the optimistic value
      // gets replaced with the authoritative number from the server.
      refreshStats()
      return { success: true, data: data && data.data }
    } catch (error) {
      console.error('Place bet error:', error)
      toast.error('Network error while placing bet')
      return { success: false, message: error.message }
    }
  }, [incrementLocalBetCount, refreshStats])

  const value = {
    stats,
    isLoading,
    fetchStats,
    refreshStats,
    placeBet,
    betsVersion
  }

  return (
    <BetsContext.Provider value={value}>
      {children}
    </BetsContext.Provider>
  )
}

export default BetsContext
