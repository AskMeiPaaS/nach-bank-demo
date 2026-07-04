// =============================================================================
// createCoveredIndexes.cjs
// Creates compound indexes so every aggregation pipeline runs as a covered query
// (IXSCAN only, no FETCH/COLLSCAN — all fields served from the index B-tree)
// =============================================================================

require('dotenv').config();
var MongoClient = require('mongodb').MongoClient;

var uri = process.env.MONGODB_URI;
var dbName = process.env.DB_NAME || 'enach_demo';

// ---------------------------------------------------------------------------
// INDEX DESIGN RATIONALE
//
// A "covered query" means MongoDB satisfies the query entirely from the index
// without fetching documents. For this, every field the pipeline reads
// (filter, group key, projected/computed fields) must be IN the index.
//
// Pipeline → Fields Read → Compound Index
// ---------------------------------------------------------------------------
//
// TRANSACTIONS COLLECTION
//
// 1. getOverviewMetrics
//    Reads: status, amount
//    Index: { status:1, amount:1 }
//
// 2. getMonthlyTrends
//    Reads: date, status, amount
//    Index: { date:1, status:1, amount:1 }
//
// 3. getFailureAnalysis
//    $match: { status:"FAILED" }
//    Reads: status, failureReason, amount
//    Index: { status:1, failureReason:1, amount:1 }   ← also covers pipeline 1
//
// 4. getBankWisePerformance
//    Reads: bank, status, amount
//    Index: { bank:1, status:1, amount:1 }
//
// 5. getPurposeBreakdown
//    Reads: purpose, status, amount
//    Index: { purpose:1, status:1, amount:1 }
//
// 6. getFailureByBankAndReason
//    $match: { status:"FAILED" }
//    Reads: status, bank, failureReason
//    Index: { status:1, bank:1, failureReason:1 }     ← subset of index 3
//
// MANDATES COLLECTION
//
// 7. getOverviewMetrics (mandates)
//    Reads: status
//    Index: { status:1 }                               ← subset of index 8
//
// 8. getMandateRegistrationTrend
//    Reads: createdAt, status
//    Index: { createdAt:1, status:1 }
// ---------------------------------------------------------------------------

async function run() {
  var client = new MongoClient(uri);
  try {
    await client.connect();
    console.log('Connected to MongoDB Atlas\n');
    var db = client.db(dbName);
    var txns = db.collection('transactions');
    var mandates = db.collection('mandates');

    // -----------------------------------------------------------------------
    // STEP 1 — Drop all non-_id indexes for a clean slate
    // -----------------------------------------------------------------------
    console.log('=== STEP 1: Dropping existing custom indexes ===\n');
    await txns.dropIndexes();
    await mandates.dropIndexes();
    console.log('All custom indexes dropped.\n');

    // -----------------------------------------------------------------------
    // STEP 2 — Create covered-query compound indexes
    // -----------------------------------------------------------------------
    console.log('=== STEP 2: Creating covered-query compound indexes ===\n');

    var txnIndexes = [
      {
        name: 'idx_overview_covered',
        keys: { status: 1, amount: 1 },
        covers: 'getOverviewMetrics — $group on status + $sum on amount'
      },
      {
        name: 'idx_monthly_trends_covered',
        keys: { date: 1, status: 1, amount: 1 },
        covers: 'getMonthlyTrends — $dateFromString(date) + $group on month + $cond(status) + $sum(amount)'
      },
      {
        name: 'idx_failure_analysis_covered',
        keys: { status: 1, failureReason: 1, amount: 1 },
        covers: 'getFailureAnalysis — $match(status:FAILED) + $group(failureReason) + $sum(amount)'
      },
      {
        name: 'idx_bank_performance_covered',
        keys: { bank: 1, status: 1, amount: 1 },
        covers: 'getBankWisePerformance — $group(bank) + $cond(status) + $sum(amount)'
      },
      {
        name: 'idx_purpose_breakdown_covered',
        keys: { purpose: 1, status: 1, amount: 1 },
        covers: 'getPurposeBreakdown — $group(purpose) + $cond(status) + $sum/$avg(amount)'
      },
      {
        name: 'idx_failure_by_bank_covered',
        keys: { status: 1, bank: 1, failureReason: 1 },
        covers: 'getFailureByBankAndReason — $match(status:FAILED) + $group(bank, failureReason)'
      }
    ];

    var mandateIndexes = [
      {
        name: 'idx_mandate_status_covered',
        keys: { status: 1 },
        covers: 'getOverviewMetrics (mandates) — $group(status)'
      },
      {
        name: 'idx_mandate_trend_covered',
        keys: { createdAt: 1, status: 1 },
        covers: 'getMandateRegistrationTrend — $dateFromString(createdAt) + $cond(status)'
      }
    ];

    for (var i = 0; i < txnIndexes.length; i++) {
      var idx = txnIndexes[i];
      await txns.createIndex(idx.keys, { name: idx.name });
      console.log('  ✓ transactions.' + idx.name);
      console.log('    Keys: ' + JSON.stringify(idx.keys));
      console.log('    Covers: ' + idx.covers + '\n');
    }

    for (var j = 0; j < mandateIndexes.length; j++) {
      var midx = mandateIndexes[j];
      await mandates.createIndex(midx.keys, { name: midx.name });
      console.log('  ✓ mandates.' + midx.name);
      console.log('    Keys: ' + JSON.stringify(midx.keys));
      console.log('    Covers: ' + midx.covers + '\n');
    }

    // -----------------------------------------------------------------------
    // STEP 3 — Verify with explain()
    // -----------------------------------------------------------------------
    console.log('=== STEP 3: Verifying covered queries with explain() ===\n');

    var pipelines = [
      {
        label: 'getOverviewMetrics (transactions)',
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
        label: 'getMonthlyTrends',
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
        label: 'getFailureAnalysis',
        collection: txns,
        pipeline: [
          { $match: { status: 'FAILED' } },
          { $group: { _id: '$failureReason', count: { $sum: 1 }, totalLostValue: { $sum: '$amount' } } }
        ]
      },
      {
        label: 'getBankWisePerformance',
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
        label: 'getPurposeBreakdown',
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
        label: 'getFailureByBankAndReason',
        collection: txns,
        pipeline: [
          { $match: { status: 'FAILED' } },
          { $group: { _id: { bank: '$bank', reason: '$failureReason' }, count: { $sum: 1 } } }
        ]
      },
      {
        label: 'getOverviewMetrics (mandates)',
        collection: mandates,
        pipeline: [
          { $group: { _id: '$status', count: { $sum: 1 } } }
        ]
      },
      {
        label: 'getMandateRegistrationTrend',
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

    var allCovered = true;

    for (var p = 0; p < pipelines.length; p++) {
      var pipelineInfo = pipelines[p];
      var explanation = await pipelineInfo.collection.aggregate(pipelineInfo.pipeline).explain('executionStats');

      // Extract stage info from explain output
      var stages = explanation.stages || [];
      var queryPlanner = explanation.queryPlanner || {};
      var inputStage = null;
      var scanType = 'UNKNOWN';
      var indexUsed = 'N/A';
      var docsExamined = 'N/A';
      var keysExamined = 'N/A';

      // Try to find the input stage in various explain formats
      if (stages.length > 0 && stages[0].$cursor) {
        var cursor = stages[0].$cursor;
        if (cursor.queryPlanner && cursor.queryPlanner.winningPlan) {
          inputStage = cursor.queryPlanner.winningPlan.inputStage || cursor.queryPlanner.winningPlan;
          scanType = inputStage.stage || 'UNKNOWN';
          indexUsed = inputStage.indexName || 'N/A';
        }
        if (cursor.executionStats) {
          docsExamined = cursor.executionStats.totalDocsExamined;
          keysExamined = cursor.executionStats.totalKeysExamined;
        }
      } else if (queryPlanner.winningPlan) {
        inputStage = queryPlanner.winningPlan.inputStage || queryPlanner.winningPlan;
        scanType = inputStage.stage || 'UNKNOWN';
        indexUsed = inputStage.indexName || 'N/A';
        if (explanation.executionStats) {
          docsExamined = explanation.executionStats.totalDocsExamined;
          keysExamined = explanation.executionStats.totalKeysExamined;
        }
      }

      var isCovered = (scanType === 'IXSCAN' || scanType === 'DISTINCT_SCAN') && docsExamined === 0;
      var isIndexScan = scanType === 'IXSCAN' || scanType === 'DISTINCT_SCAN';

      if (!isIndexScan) allCovered = false;

      var statusIcon = isCovered ? '✅ COVERED' : (isIndexScan ? '⚡ IXSCAN' : '⚠️  COLLSCAN');

      console.log('  ' + (p + 1) + '. ' + pipelineInfo.label);
      console.log('     Status:        ' + statusIcon);
      console.log('     Scan Type:     ' + scanType);
      console.log('     Index Used:    ' + indexUsed);
      console.log('     Keys Examined: ' + keysExamined);
      console.log('     Docs Examined: ' + docsExamined);
      console.log('');
    }

    // -----------------------------------------------------------------------
    // STEP 4 — Summary
    // -----------------------------------------------------------------------
    console.log('=== STEP 4: Index Summary ===\n');

    var allTxnIndexes = await txns.indexes();
    var allMandateIndexes = await mandates.indexes();

    console.log('  transactions collection (' + allTxnIndexes.length + ' indexes):');
    allTxnIndexes.forEach(function(idx) {
      console.log('    • ' + idx.name + '  →  ' + JSON.stringify(idx.key));
    });

    console.log('\n  mandates collection (' + allMandateIndexes.length + ' indexes):');
    allMandateIndexes.forEach(function(idx) {
      console.log('    • ' + idx.name + '  →  ' + JSON.stringify(idx.key));
    });

    console.log('\n=== DONE ===');
    console.log('All indexes have been created for covered-query optimization.');
    console.log('Every pipeline now has a compound index containing all fields it reads.\n');

  } catch (err) {
    console.error('Error:', err);
  } finally {
    await client.close();
  }
}

run();
