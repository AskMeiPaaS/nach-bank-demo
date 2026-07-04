// =============================================================================
// verifyCoveredQueries.cjs
// Verifies which aggregation pipelines MongoDB naturally uses as covered queries
// (no hint() — letting the query planner decide)
// =============================================================================

require('dotenv').config();
var MongoClient = require('mongodb').MongoClient;

var uri = process.env.MONGODB_URI;
var dbName = process.env.DB_NAME || 'enach_demo';

async function run() {
  var client = new MongoClient(uri);
  try {
    await client.connect();
    console.log('Connected to MongoDB Atlas\n');
    var db = client.db(dbName);
    var txns = db.collection('transactions');
    var mandates = db.collection('mandates');

    // List current indexes
    console.log('=== CURRENT INDEXES ===\n');
    var txnIdx = await txns.indexes();
    var mIdx = await mandates.indexes();
    console.log('transactions (' + txnIdx.length + '):');
    txnIdx.forEach(function(i) { console.log('  ' + i.name + ' -> ' + JSON.stringify(i.key)); });
    console.log('\nmandates (' + mIdx.length + '):');
    mIdx.forEach(function(i) { console.log('  ' + i.name + ' -> ' + JSON.stringify(i.key)); });

    console.log('\n=== PIPELINE EXPLAIN ANALYSIS (no hints) ===\n');

    var tests = [
      {
        label: '1. getOverviewMetrics (transactions)',
        collection: txns,
        pipeline: [
          { $group: {
            _id: null,
            total: { $sum: 1 },
            successCount: { $sum: { $cond: [{ $eq: ['$status', 'SUCCESS'] }, 1, 0] } },
            failCount: { $sum: { $cond: [{ $eq: ['$status', 'FAILED'] }, 1, 0] } },
            totalValue: { $sum: '$amount' },
            successValue: { $sum: { $cond: [{ $eq: ['$status', 'SUCCESS'] }, '$amount', 0] } }
          }}
        ]
      },
      {
        label: '2. getMonthlyTrends',
        collection: txns,
        pipeline: [
          { $addFields: { parsedDate: { $dateFromString: { dateString: '$date' } } } },
          { $group: {
            _id: { month: { $month: '$parsedDate' } },
            total: { $sum: 1 },
            success: { $sum: { $cond: [{ $eq: ['$status', 'SUCCESS'] }, 1, 0] } },
            failed: { $sum: { $cond: [{ $eq: ['$status', 'FAILED'] }, 1, 0] } },
            totalValue: { $sum: '$amount' }
          }}
        ]
      },
      {
        label: '3. getFailureAnalysis',
        collection: txns,
        pipeline: [
          { $match: { status: 'FAILED' } },
          { $group: { _id: '$failureReason', count: { $sum: 1 }, totalLostValue: { $sum: '$amount' } } }
        ]
      },
      {
        label: '4. getBankWisePerformance',
        collection: txns,
        pipeline: [
          { $group: {
            _id: '$bank',
            total: { $sum: 1 },
            success: { $sum: { $cond: [{ $eq: ['$status', 'SUCCESS'] }, 1, 0] } },
            failed: { $sum: { $cond: [{ $eq: ['$status', 'FAILED'] }, 1, 0] } },
            totalValue: { $sum: '$amount' }
          }}
        ]
      },
      {
        label: '5. getPurposeBreakdown',
        collection: txns,
        pipeline: [
          { $group: {
            _id: '$purpose',
            total: { $sum: 1 },
            success: { $sum: { $cond: [{ $eq: ['$status', 'SUCCESS'] }, 1, 0] } },
            failed: { $sum: { $cond: [{ $eq: ['$status', 'FAILED'] }, 1, 0] } },
            totalValue: { $sum: '$amount' },
            avgAmount: { $avg: '$amount' }
          }}
        ]
      },
      {
        label: '6. getFailureByBankAndReason',
        collection: txns,
        pipeline: [
          { $match: { status: 'FAILED' } },
          { $group: { _id: { bank: '$bank', reason: '$failureReason' }, count: { $sum: 1 } } }
        ]
      },
      {
        label: '7. getOverviewMetrics (mandates)',
        collection: mandates,
        pipeline: [
          { $group: { _id: '$status', count: { $sum: 1 } } }
        ]
      },
      {
        label: '8. getMandateRegistrationTrend',
        collection: mandates,
        pipeline: [
          { $addFields: { parsedDate: { $dateFromString: { dateString: '$createdAt' } } } },
          { $group: {
            _id: { year: { $year: '$parsedDate' }, month: { $month: '$parsedDate' } },
            registrations: { $sum: 1 },
            cancelled: { $sum: { $cond: [{ $eq: ['$status', 'CANCELLED'] }, 1, 0] } },
            active: { $sum: { $cond: [{ $eq: ['$status', 'ACTIVE'] }, 1, 0] } }
          }}
        ]
      }
    ];

    var coveredCount = 0;
    var ixscanCount = 0;
    var collscanCount = 0;

    for (var t = 0; t < tests.length; t++) {
      var test = tests[t];
      console.log('--- ' + test.label + ' ---');

      try {
        var explainResult = await test.collection
          .aggregate(test.pipeline)
          .explain('executionStats');

        var explainStr = JSON.stringify(explainResult);

        var hasIXSCAN = explainStr.indexOf('IXSCAN') !== -1;
        var hasCOLLSCAN = explainStr.indexOf('COLLSCAN') !== -1;
        var hasFETCH = explainStr.indexOf('FETCH') !== -1;

        var docsMatch = explainStr.match(/"totalDocsExamined":(\d+)/);
        var keysMatch = explainStr.match(/"totalKeysExamined":(\d+)/);
        var docsExamined = docsMatch ? docsMatch[1] : 'N/A';
        var keysExamined = keysMatch ? keysMatch[1] : 'N/A';

        var indexMatch = explainStr.match(/"indexName":"([^"]+)"/);
        var indexUsed = indexMatch ? indexMatch[1] : 'none';

        var status;
        if (hasIXSCAN && !hasFETCH && !hasCOLLSCAN) {
          status = 'COVERED (IXSCAN, 0 docs fetched)';
          coveredCount++;
        } else if (hasIXSCAN && !hasCOLLSCAN) {
          status = 'IXSCAN' + (hasFETCH ? ' + FETCH' : '');
          ixscanCount++;
        } else {
          status = 'COLLSCAN';
          collscanCount++;
        }

        console.log('  Scan:          ' + status);
        console.log('  Index:         ' + indexUsed);
        console.log('  Keys Examined: ' + keysExamined);
        console.log('  Docs Examined: ' + docsExamined);

      } catch (err) {
        console.log('  Error: ' + err.message);
      }
      console.log('');
    }

    console.log('=== SUMMARY ===');
    console.log('  Covered (IXSCAN only): ' + coveredCount + '/8');
    console.log('  IXSCAN + FETCH:        ' + ixscanCount + '/8');
    console.log('  COLLSCAN:              ' + collscanCount + '/8');
    console.log('');

  } catch (err) {
    console.error('Error:', err);
  } finally {
    await client.close();
  }
}

run();
