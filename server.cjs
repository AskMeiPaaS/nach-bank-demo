require('dotenv').config();
const http = require('http');
const { MongoClient } = require('mongodb');
const url = require('url');

const PORT = 3001;
const uri = process.env.MONGODB_URI;
const dbName = process.env.DB_NAME || 'enach_demo';

let db;

async function connectDB() {
  const client = new MongoClient(uri);
  await client.connect();
  db = client.db(dbName);
  console.log('Connected to MongoDB Atlas');
  return client;
}

// --- AGGREGATION PIPELINES ---

async function getOverviewMetrics() {
  var txns = db.collection('transactions');
  var mandates = db.collection('mandates');

  var statusPipeline = [
    { $group: {
      _id: null,
      total: { $sum: 1 },
      successCount: { $sum: { $cond: [{ $eq: ['$status', 'SUCCESS'] }, 1, 0] } },
      failCount: { $sum: { $cond: [{ $eq: ['$status', 'FAILED'] }, 1, 0] } },
      totalValue: { $sum: '$amount' },
      successValue: { $sum: { $cond: [{ $eq: ['$status', 'SUCCESS'] }, '$amount', 0] } }
    }}
  ];

  var mandatePipeline = [
    { $group: {
      _id: '$status',
      count: { $sum: 1 }
    }}
  ];

  var results = await Promise.all([
    txns.aggregate(statusPipeline).toArray(),
    mandates.aggregate(mandatePipeline).toArray()
  ]);

  var txnStats = results[0][0] || {};
  var mandateStats = {};
  results[1].forEach(function(r) { mandateStats[r._id] = r.count; });

  return {
    totalTransactions: txnStats.total || 0,
    successCount: txnStats.successCount || 0,
    failCount: txnStats.failCount || 0,
    successRate: txnStats.total ? ((txnStats.successCount / txnStats.total) * 100).toFixed(1) : 0,
    totalValue: txnStats.totalValue || 0,
    successValue: txnStats.successValue || 0,
    activeMandates: mandateStats['ACTIVE'] || 0,
    cancelledMandates: mandateStats['CANCELLED'] || 0
  };
}

async function getMonthlyTrends() {
  var pipeline = [
    { $addFields: {
      parsedDate: { $dateFromString: { dateString: '$date' } }
    }},
    { $group: {
      _id: { month: { $month: '$parsedDate' } },
      total: { $sum: 1 },
      success: { $sum: { $cond: [{ $eq: ['$status', 'SUCCESS'] }, 1, 0] } },
      failed: { $sum: { $cond: [{ $eq: ['$status', 'FAILED'] }, 1, 0] } },
      totalValue: { $sum: '$amount' }
    }},
    { $sort: { '_id.month': 1 } },
    { $project: {
      month: '$_id.month',
      total: 1,
      success: 1,
      failed: 1,
      totalValue: 1,
      successRate: { $round: [{ $multiply: [{ $divide: ['$success', '$total'] }, 100] }, 1] },
      _id: 0
    }}
  ];
  return db.collection('transactions').aggregate(pipeline).toArray();
}

async function getFailureAnalysis() {
  var pipeline = [
    { $match: { status: 'FAILED' } },
    { $group: {
      _id: '$failureReason',
      count: { $sum: 1 },
      totalLostValue: { $sum: '$amount' }
    }},
    { $sort: { count: -1 } },
    { $project: {
      reason: '$_id',
      count: 1,
      totalLostValue: 1,
      _id: 0
    }}
  ];
  return db.collection('transactions').aggregate(pipeline).toArray();
}

async function getBankWisePerformance() {
  var pipeline = [
    { $group: {
      _id: '$bank',
      total: { $sum: 1 },
      success: { $sum: { $cond: [{ $eq: ['$status', 'SUCCESS'] }, 1, 0] } },
      failed: { $sum: { $cond: [{ $eq: ['$status', 'FAILED'] }, 1, 0] } },
      totalValue: { $sum: '$amount' }
    }},
    { $project: {
      bank: '$_id',
      total: 1,
      success: 1,
      failed: 1,
      totalValue: 1,
      successRate: { $round: [{ $multiply: [{ $divide: ['$success', '$total'] }, 100] }, 1] },
      _id: 0
    }},
    { $sort: { total: -1 } }
  ];
  return db.collection('transactions').aggregate(pipeline).toArray();
}

async function getPurposeBreakdown() {
  var pipeline = [
    { $group: {
      _id: '$purpose',
      total: { $sum: 1 },
      success: { $sum: { $cond: [{ $eq: ['$status', 'SUCCESS'] }, 1, 0] } },
      failed: { $sum: { $cond: [{ $eq: ['$status', 'FAILED'] }, 1, 0] } },
      totalValue: { $sum: '$amount' },
      avgAmount: { $avg: '$amount' }
    }},
    { $project: {
      purpose: '$_id',
      total: 1,
      success: 1,
      failed: 1,
      totalValue: 1,
      avgAmount: { $round: ['$avgAmount', 0] },
      successRate: { $round: [{ $multiply: [{ $divide: ['$success', '$total'] }, 100] }, 1] },
      _id: 0
    }},
    { $sort: { total: -1 } }
  ];
  return db.collection('transactions').aggregate(pipeline).toArray();
}

async function getFailureByBankAndReason() {
  var pipeline = [
    { $match: { status: 'FAILED' } },
    { $group: {
      _id: { bank: '$bank', reason: '$failureReason' },
      count: { $sum: 1 }
    }},
    { $sort: { count: -1 } },
    { $group: {
      _id: '$_id.bank',
      reasons: { $push: { reason: '$_id.reason', count: '$count' } },
      totalFailures: { $sum: '$count' }
    }},
    { $project: {
      bank: '$_id',
      reasons: 1,
      totalFailures: 1,
      _id: 0
    }},
    { $sort: { totalFailures: -1 } }
  ];
  return db.collection('transactions').aggregate(pipeline).toArray();
}

async function getMandateRegistrationTrend() {
  var pipeline = [
    { $addFields: {
      parsedDate: { $dateFromString: { dateString: '$createdAt' } }
    }},
    { $group: {
      _id: { year: { $year: '$parsedDate' }, month: { $month: '$parsedDate' } },
      registrations: { $sum: 1 },
      cancelled: { $sum: { $cond: [{ $eq: ['$status', 'CANCELLED'] }, 1, 0] } },
      active: { $sum: { $cond: [{ $eq: ['$status', 'ACTIVE'] }, 1, 0] } }
    }},
    { $sort: { '_id.year': 1, '_id.month': 1 } },
    { $project: {
      year: '$_id.year',
      month: '$_id.month',
      registrations: 1,
      cancelled: 1,
      active: 1,
      _id: 0
    }}
  ];
  return db.collection('mandates').aggregate(pipeline).toArray();
}

async function getHighRiskMandates() {
  var pipeline = [
    { $match: { status: 'ACTIVE' } },
    { $lookup: { from: 'transactions', localField: 'mandateId', foreignField: 'mandateId', as: 'txns' } },
    { $addFields: {
      totalTxns: { $size: '$txns' },
      failedTxns: { $size: { $filter: { input: '$txns', as: 't', cond: { $eq: ['$$t.status', 'FAILED'] } } } },
      totalLost: { $sum: { $map: { input: { $filter: { input: '$txns', as: 't', cond: { $eq: ['$$t.status', 'FAILED'] } } }, as: 'f', in: '$$f.amount' } } }
    }},
    { $addFields: {
      failureRate: { $cond: [{ $gt: ['$totalTxns', 0] }, { $multiply: [{ $divide: ['$failedTxns', '$totalTxns'] }, 100] }, 0] }
    }},
    { $match: { failedTxns: { $gt: 0 } } },
    { $project: { _id: 0, mandateId: 1, bank: 1, purpose: 1, amount: 1, totalTxns: 1, failedTxns: 1, failureRate: { $round: ['$failureRate', 1] }, totalLost: 1 } },
    { $sort: { failureRate: -1, totalLost: -1 } },
    { $limit: 10 }
  ];
  return db.collection('mandates').aggregate(pipeline).toArray();
}

// --- HTTP SERVER ---

var server = http.createServer(async function(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  var parsedUrl = url.parse(req.url, true);
  var pathname = parsedUrl.pathname;

  try {
    var data;
    switch (pathname) {
      case '/api/overview':
        data = await getOverviewMetrics();
        break;
      case '/api/monthly-trends':
        data = await getMonthlyTrends();
        break;
      case '/api/failure-analysis':
        data = await getFailureAnalysis();
        break;
      case '/api/bank-performance':
        data = await getBankWisePerformance();
        break;
      case '/api/purpose-breakdown':
        data = await getPurposeBreakdown();
        break;
      case '/api/failure-by-bank':
        data = await getFailureByBankAndReason();
        break;
      case '/api/mandate-trends':
        data = await getMandateRegistrationTrend();
        break;
      case '/api/high-risk-mandates':
        data = await getHighRiskMandates();
        break;
      default:
        res.writeHead(404);
        res.end(JSON.stringify({ error: 'Not Found' }));
        return;
    }
    res.writeHead(200);
    res.end(JSON.stringify(data));
  } catch (err) {
    console.error('API Error:', err);
    res.writeHead(500);
    res.end(JSON.stringify({ error: 'Internal Server Error' }));
  }
});

connectDB().then(function() {
  server.listen(PORT, function() {
    console.log('API Server running at http://localhost:' + PORT);
    console.log('Available endpoints:');
    console.log('  GET /api/overview');
    console.log('  GET /api/monthly-trends');
    console.log('  GET /api/failure-analysis');
    console.log('  GET /api/bank-performance');
    console.log('  GET /api/purpose-breakdown');
    console.log('  GET /api/failure-by-bank');
    console.log('  GET /api/mandate-trends');
    console.log('  GET /api/high-risk-mandates');
  });
}).catch(function(err) {
  console.error('Failed to connect to MongoDB:', err);
  process.exit(1);
});
