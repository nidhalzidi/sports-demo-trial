const express = require('express');
const Fixture = require('../models/Fixture');
const UserBets = require('../models/UserBets');

const router = new express.Router();

// Helper: pick the user identifier off the JWT payload regardless of shape
function getUserId(req) {
    if (!req.user) return null;
    return req.user.id || req.user._id || req.user.walletAddress || null;
}

// GET /bets/user-stats - Aggregate stats for the currently authenticated user
// Used by the dashboard to render the "Total Bets", "Win Rate", "Total Wagered"
// and "ROI" cards.  Counts every UserBet document that belongs to the user.
router.get('/user-stats', async (req, res) => {
    try {
        const userId = getUserId(req);

        if (!userId) {
            return res.status(200).json({
                success: true,
                message: '',
                data: {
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
            });
        }

        const userBets = await UserBets.find({ userId });

        // Bets are "pending" by default.  They become wins/losses only after a
        // fixture is completed, which the rest of the app does not yet track,
        // so pending == totalBets in the current state of the codebase.
        const totalBets = userBets.length;
        const wins = 0;
        const losses = 0;
        const pending = totalBets;

        // We do not yet track per-bet stake, so totalWagered / totalWon are 0
        // until that data is wired through.  The shape is fixed here so the
        // dashboard does not need to change again later.
        const totalWagered = 0;
        const totalWon = 0;
        const netProfit = totalWon - totalWagered;
        const winRate = totalBets > 0 ? Math.round((wins / totalBets) * 1000) / 10 : 0;
        const roi = totalWagered > 0 ? Math.round((netProfit / totalWagered) * 1000) / 10 : 0;

        const recentBets = userBets
            .slice()
            .sort((a, b) => new Date(b._id.getTimestamp()) - new Date(a._id.getTimestamp()))
            .slice(0, 5)
            .map(bet => ({
                id: bet._id,
                gameId: bet.gameId,
                homeTeamGoals: bet.homeTeamGoals,
                awayTeamGoals: bet.awayTeamGoals,
                sign: bet.sign,
                status: 'pending',
                date: bet._id.getTimestamp().toISOString()
            }));

        return res.status(200).json({
            success: true,
            message: '',
            data: {
                totalBets,
                wins,
                losses,
                pending,
                totalWagered,
                totalWon,
                netProfit,
                winRate,
                roi,
                recentBets
            }
        });
    } catch (err) {
        console.log(err);
        return res.status(500).json({
            success: false,
            message: 'Failed to load user stats',
            data: {}
        });
    }
});

router.get('/get-active-round', async (req, res) => {
    let activeFixtures = await Fixture
        .find({ 'isActive': true })
        .populate({
            path: 'gameStats',
            model: 'Game',
            populate: {
                path: 'homeTeamId awayTeamId',
                model: 'Team'
            }
        });

    if (activeFixtures.length !== 1) {
        return res.status(200).json({
            success: false,
            message: 'There is no active round currently, please come back again later!',
            data: {}
        });
    }    

    let activeFixture = activeFixtures[0];

    if(activeFixture.betsAcceptedBy < Date.now()) {
        return res.status(200).json({
            success: false,
            message: 'Sorry, we are no longer accepting bets for this round',
            data: {}
        });
    }

    //Check if user already bet for this round
    const userId = req.user._id;
    const gameIds = activeFixture.gameStats.map(g => g._id)

    let existingBets = await UserBets.find({
        userId: userId,
        gameId: { $in: gameIds }
    })

    if (existingBets.length > 0) {
        activeFixture = JSON.stringify(activeFixture);
        activeFixture = JSON.parse(activeFixture);
        activeFixture.gameStats = GetGameStatsWithExistingBets(activeFixture, existingBets)
    }

    return res.status(200).json({
        success: true,
        message: ``,
        data: activeFixture
    });
})

function GetGameStatsWithExistingBets(fixture, bets) {
    let arr = [];

    for (let game of fixture.gameStats) {
        //game.toObject();

        let bet = bets.filter(b => b.gameId == game._id)[0];

        game['homeTeamGoals'] = bet.homeTeamGoals
        game['awayTeamGoals'] = bet.awayTeamGoals

        arr.push(game);
    }
    return arr;
}

router.post('/submit', async (req, res) => {
    const userId = getUserId(req);
    if (!userId) {
        return res.status(401).json({
            success: false,
            message: 'Unauthorized',
            data: {}
        });
    }

    const gameIds = Object.values(req.body)
        .filter(g => g.gameId !== '')
        .map(g => g.gameId);

    try {
        //delete existing bets if any
        await UserBets.remove({
            userId: userId,
            gameId: { $in: gameIds }
        })

        //create new bets
        for (let game of Object.values(req.body)) {
            game.userId = userId;
            await new UserBets(game).save();
        }

        return res.status(200).json({
            success: true,
            message: ``,
            data: {}
        });

    } catch (err) {
        console.log(err)
        return res.status(500).json({
            success: false,
            message: err,
            data: {}
        })
    }
})

module.exports = router;