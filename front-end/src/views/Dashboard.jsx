import { useState, useEffect } from 'react'
import { useLocation } from 'wouter'
import { useAuth } from '../contexts/AuthContext'
import { useWallet } from '../contexts/WalletContext'
import { useBets } from '../contexts/BetsContext'
import { motion } from 'framer-motion'
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Trophy,
  Target,
  Activity,
  ArrowRight,
  Plus,
  Eye,
  Calendar,
  Clock,
  Star,
  Zap,
  BarChart3,
  PieChart,
  Wallet,
  Settings
} from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart as RechartsPieChart, Pie, Cell } from 'recharts'
import toast from 'react-hot-toast'

const Dashboard = () => {
  const [, setLocation] = useLocation()
  const { user } = useAuth()
  const { balance, walletType } = useWallet()
  const { stats: betStats, isLoading: betsLoading, fetchStats } = useBets()

  const [recentBets, setRecentBets] = useState([])
  const [performanceData, setPerformanceData] = useState([])
  const [bettingPatterns, setBettingPatterns] = useState([])
  const [isInitialLoading, setIsInitialLoading] = useState(true)

  useEffect(() => {
    loadDashboardData()
  }, [])

  // Re-fetch the user bet stats every time the Dashboard becomes visible
  // (e.g. after the user returns from /place-bet).  This guarantees that
  // the "Total Bets" counter reflects the latest state.
  useEffect(() => {
    fetchStats()
  }, [fetchStats])

  const loadDashboardData = async () => {
    setIsInitialLoading(true)
    try {
      // Fetch real bet stats and chart / pattern data in parallel
      await Promise.all([
        fetchStats(),
        loadRecentBets(),
        loadPerformanceData(),
        loadBettingPatterns()
      ])
    } catch (error) {
      console.error('Failed to load dashboard data:', error)
      toast.error('Failed to load dashboard data')
    } finally {
      setIsInitialLoading(false)
    }
  }

  const loadRecentBets = async () => {
    // Pull from /api/bets/user-stats (most recent 5) when available.
    // Falls back to empty array so we never show fake bets.
    try {
      const token = window.localStorage.getItem('auth_token')
      const headers = { 'Accept': 'application/json' }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const response = await fetch('/api/bets/user-stats', { headers })
      if (response.ok) {
        const data = await response.json()
        if (data && data.success && Array.isArray(data.data?.recentBets)) {
          setRecentBets(data.data.recentBets)
          return
        }
      }
    } catch (error) {
      console.error('Failed to load recent bets:', error)
    }
    setRecentBets([])
  }

  const loadPerformanceData = async () => {
    // Real performance data is sourced from /api/analytics/performance-chart.
    // Falls back to an empty chart so the dashboard never lies about
    // historical performance the user has not actually generated.
    try {
      const response = await fetch('/api/analytics/performance-chart?timeframe=7d')
      if (response.ok) {
        const data = await response.json()
        const perf = data?.data?.performance
        if (Array.isArray(perf) && perf.length > 0) {
          const formatted = perf.map(d => ({
            date: d.date ? new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '',
            profit: Number(d.cumulativeProfit) || 0
          }))
          setPerformanceData(formatted)
          return
        }
      }
    } catch (error) {
      console.error('Failed to load performance data:', error)
    }
    setPerformanceData([])
  }

  const loadBettingPatterns = async () => {
    // Real betting patterns come from /api/analytics/patterns.
    // Falls back to an empty array.
    try {
      const response = await fetch('/api/analytics/patterns')
      if (response.ok) {
        const data = await response.json()
        const betTypes = data?.data?.patterns?.betTypes
        if (betTypes && typeof betTypes === 'object') {
          const palette = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899']
          const patterns = Object.entries(betTypes).map(([name, info], idx) => ({
            name: name.charAt(0).toUpperCase() + name.slice(1),
            value: Number(info?.total) || 0,
            color: palette[idx % palette.length]
          })).filter(p => p.value > 0)
          setBettingPatterns(patterns)
          return
        }
      }
    } catch (error) {
      console.error('Failed to load betting patterns:', error)
    }
    setBettingPatterns([])
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'won': return 'text-green-500 bg-green-500/10'
      case 'lost': return 'text-red-500 bg-red-500/10'
      case 'pending': return 'text-yellow-500 bg-yellow-500/10'
      default: return 'text-gray-500 bg-gray-500/10'
    }
  }

  const getStatusIcon = (status) => {
    switch (status) {
      case 'won': return '🏆'
      case 'lost': return '❌'
      case 'pending': return '⏳'
      default: return '❓'
    }
  }

  const quickActions = [
    {
      title: 'Place New Bet',
      icon: Plus,
      color: 'from-blue-500 to-purple-500',
      action: () => setLocation('/games')
    },
    {
      title: 'View Predictions',
      icon: Star,
      color: 'from-yellow-500 to-orange-500',
      action: () => setLocation('/predictions')
    },
    {
      title: 'Analytics',
      icon: BarChart3,
      color: 'from-green-500 to-teal-500',
      action: () => setLocation('/analytics')
    },
    {
      title: 'Wallet',
      icon: Wallet,
      color: 'from-purple-500 to-pink-500',
      action: () => setLocation('/wallet')
    }
  ]

  if (isInitialLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-white text-lg">Loading your dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      <div className="container mx-auto px-4 py-8">
        {/* Welcome Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8"
        >
          <h1 className="text-4xl font-bold text-white mb-2">
            Welcome back, {user?.username || 'Champion'}! 👋
          </h1>
          <p className="text-gray-300">
            Ready to make some winning predictions for the World Cup?
          </p>
        </motion.div>

        {/* Stats Overview */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8"
        >
          <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-white/20">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-400 text-sm">Total Bets</p>
                <p className="text-2xl font-bold text-white" data-testid="total-bets">{betStats.totalBets}</p>
              </div>
              <div className="w-12 h-12 bg-blue-500/20 rounded-xl flex items-center justify-center">
                <Target className="w-6 h-6 text-blue-400" />
              </div>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-white/20">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-400 text-sm">Win Rate</p>
                <p className="text-2xl font-bold text-white">{betStats.winRate}%</p>
              </div>
              <div className="w-12 h-12 bg-green-500/20 rounded-xl flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-green-400" />
              </div>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-white/20">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-400 text-sm">Total Wagered</p>
                <p className="text-2xl font-bold text-white">${Number(betStats.totalWagered || 0).toFixed(2)}</p>
              </div>
              <div className="w-12 h-12 bg-purple-500/20 rounded-xl flex items-center justify-center">
                <DollarSign className="w-6 h-6 text-purple-400" />
              </div>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-white/20">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-400 text-sm">ROI</p>
                <p className="text-2xl font-bold text-white">{betStats.roi}%</p>
              </div>
              <div className="w-12 h-12 bg-yellow-500/20 rounded-xl flex items-center justify-center">
                <Trophy className="w-6 h-6 text-yellow-400" />
              </div>
            </div>
          </div>
        </motion.div>

        {/* Quick Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="mb-8"
        >
          <h2 className="text-2xl font-bold text-white mb-4">Quick Actions</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {quickActions.map((action, index) => (
              <motion.button
                key={action.title}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.3, delay: index * 0.1 }}
                onClick={action.action}
                className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20 hover:bg-white/20 transition-all duration-200 group"
              >
                <div className={`w-12 h-12 bg-gradient-to-r ${action.color} rounded-xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform`}>
                  <action.icon className="w-6 h-6 text-white" />
                </div>
                <p className="text-white font-medium text-sm">{action.title}</p>
              </motion.button>
            ))}
          </div>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Performance Chart */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-white/20"
          >
            <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <Activity className="w-5 h-5" />
              Performance Trend
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={performanceData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey="date" stroke="#9CA3AF" />
                  <YAxis stroke="#9CA3AF" />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#1F2937', 
                      border: '1px solid #374151',
                      borderRadius: '8px'
                    }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="profit" 
                    stroke="#3B82F6" 
                    strokeWidth={3}
                    dot={{ fill: '#3B82F6', strokeWidth: 2, r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </motion.div>

          {/* Betting Patterns */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
            className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-white/20"
          >
            <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <PieChart className="w-5 h-5" />
              Betting Patterns
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsPieChart>
                  <Pie
                    data={bettingPatterns}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {bettingPatterns.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#1F2937', 
                      border: '1px solid #374151',
                      borderRadius: '8px'
                    }}
                  />
                </RechartsPieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-4">
              {bettingPatterns.map((pattern, index) => (
                <div key={pattern.name} className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 rounded-full" 
                    style={{ backgroundColor: pattern.color }}
                  ></div>
                  <span className="text-sm text-gray-300">{pattern.name}</span>
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Recent Bets */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5 }}
          className="mt-8"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold text-white">Recent Bets</h2>
            <button
              onClick={() => setLocation('/games')}
              className="text-blue-400 hover:text-blue-300 flex items-center gap-2 transition-colors"
            >
              View Games
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="bg-white/10 backdrop-blur-lg rounded-2xl border border-white/20 overflow-hidden">
            {recentBets.length === 0 ? (
              <div className="p-8 text-center">
                <Target className="w-10 h-10 text-gray-400 mx-auto mb-3" />
                <h4 className="text-white font-medium mb-1">No bets placed yet</h4>
                <p className="text-gray-400 text-sm">Your recent bets will appear here once you place one.</p>
              </div>
            ) : (
              recentBets.map((bet, index) => {
                // Real backend bets use { id, gameId, homeTeamGoals, awayTeamGoals, sign, status, date }.
                // Render defensively in case the response shape ever changes.
                const status = bet.status || 'pending'
                const scoreLine = (bet.homeTeamGoals !== undefined && bet.awayTeamGoals !== undefined)
                  ? `${bet.homeTeamGoals} - ${bet.awayTeamGoals}`
                  : '—'
                const betLabel = bet.bet || (bet.sign ? `Sign: ${bet.sign}` : 'Bet')
                const gameLabel = bet.game || (bet.gameId ? `Game ${bet.gameId}` : 'Game')
                const dateLabel = bet.date ? new Date(bet.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''
                return (
                  <motion.div
                    key={bet.id || index}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.1 }}
                    className={`p-6 border-b border-white/10 last:border-b-0 hover:bg-white/5 transition-colors`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className="text-2xl">{getStatusIcon(status)}</span>
                          <div>
                            <h4 className="text-white font-medium">{gameLabel}</h4>
                            <p className="text-gray-400 text-sm">{betLabel} · {scoreLine}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 text-sm text-gray-300">
                          <span className={getStatusColor(status)}>
                            {status.toUpperCase()}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-gray-400 text-sm">{dateLabel}</p>
                      </div>
                    </div>
                  </motion.div>
                )
              })
            )}
          </div>
        </motion.div>
      </div>
    </div>
  )
}

export default Dashboard 