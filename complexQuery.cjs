require('dotenv').config();
const { MongoClient } = require('mongodb');

const uri = process.env.MONGODB_URI;
const dbName = process.env.DB_NAME || 'enach_demo';

async function runComplexQuery() {
  const client = new MongoClient(uri);
  try {
    await client.connect();
    console.log('Connected to MongoDB Atlas');
    const db = client.db(dbName);

    // Scenario: Find ACTIVE mandates that have a high failure rate (e.g., >50% failure rate) 
    // or specific patterns like multiple consecutive failures.
    // Here we'll do a complex aggregation starting from mandates, joining transactions,
    // and analyzing the transaction history per mandate.

    const pipeline = [
      // 1. Match only ACTIVE mandates (we only care about mandates that are still running)
      { $match: { status: 'ACTIVE' } },

      // 2. Perform a $lookup (Join) to get all transactions for this mandate
      {
        $lookup: {
          from: 'transactions',
          localField: 'mandateId',
          foreignField: 'mandateId',
          as: 'transactionHistory'
        }
      },

      // 3. Add computed fields for analysis without unwinding (more efficient)
      {
        $addFields: {
          totalTransactions: { $size: '$transactionHistory' },
          failedTransactions: {
            $size: {
              $filter: {
                input: '$transactionHistory',
                as: 'txn',
                cond: { $eq: ['$$txn.status', 'FAILED'] }
              }
            }
          },
          totalAmountAttempted: {
            $sum: '$transactionHistory.amount'
          },
          totalAmountLost: {
            $sum: {
              $map: {
                input: {
                  $filter: {
                    input: '$transactionHistory',
                    as: 'txn',
                    cond: { $eq: ['$$txn.status', 'FAILED'] }
                  }
                },
                as: 'failedTxn',
                in: '$$failedTxn.amount'
              }
            }
          }
        }
      },

      // 4. Calculate failure rate and filter for high-risk mandates
      {
        $addFields: {
          failureRate: {
            $cond: [
              { $gt: ['$totalTransactions', 0] },
              { $multiply: [{ $divide: ['$failedTransactions', '$totalTransactions'] }, 100] },
              0
            ]
          }
        }
      },

      // 5. Match mandates with a failure rate > 0 (or you could set > 30 for high risk)
      // We will look for mandates that have at least 1 failure to see some data.
      { $match: { failedTransactions: { $gt: 0 } } },

      // 6. Project the final output shape, hiding the raw transaction array
      {
        $project: {
          _id: 0,
          mandateId: 1,
          bank: 1,
          purpose: 1,
          mandateAmount: '$amount',
          totalTransactions: 1,
          failedTransactions: 1,
          failureRate: { $round: ['$failureRate', 2] },
          totalAmountLost: 1
        }
      },

      // 7. Sort by highest failure rate and highest amount lost
      { $sort: { failureRate: -1, totalAmountLost: -1 } },

      // 8. Limit to top 5 results for the demo
      { $limit: 5 }
    ];

    console.log('\nExecuting Complex $lookup Aggregation Pipeline...\n');
    
    const results = await db.collection('mandates').aggregate(pipeline).toArray();
    
    console.log('Top 5 High-Risk Active Mandates (Based on Transaction History):');
    console.table(results);

  } catch (err) {
    console.error('API Error:', err);
  } finally {
    await client.close();
  }
}

runComplexQuery();
