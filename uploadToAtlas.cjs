require('dotenv').config();
const { MongoClient } = require('mongodb');
const fs = require('fs');
const path = require('path');

const uri = process.env.MONGODB_URI;
const dbName = process.env.DB_NAME || 'enach_demo';

if (!uri || uri.includes('<username>')) {
  console.error("Error: Please update the MONGODB_URI in the .env file with your actual Atlas connection string.");
  process.exit(1);
}

async function uploadData() {
  const client = new MongoClient(uri);

  try {
    console.log("Connecting to MongoDB Atlas...");
    await client.connect();
    console.log("Connected successfully.");

    const db = client.db(dbName);

    const dataPath = path.join(__dirname, 'src', 'mockData.json');
    if (!fs.existsSync(dataPath)) {
      console.error("Data file not found at " + dataPath + ". Please run 'node generateData.cjs' first.");
      process.exit(1);
    }

    console.log("Reading mock data...");
    const data = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

    const mandatesCollection = db.collection('mandates');
    const transactionsCollection = db.collection('transactions');

    // --- VALIDATION ---
    console.log("\n=== DATA VALIDATION ===");
    console.log("Total mandates: " + data.mandates.length);
    console.log("Total transactions: " + data.transactions.length);

    var successCount = data.transactions.filter(function(t) { return t.status === 'SUCCESS'; }).length;
    var failCount = data.transactions.filter(function(t) { return t.status === 'FAILED'; }).length;
    console.log("Successful transactions: " + successCount + " (" + ((successCount / data.transactions.length) * 100).toFixed(1) + "%)");
    console.log("Failed transactions: " + failCount + " (" + ((failCount / data.transactions.length) * 100).toFixed(1) + "%)");

    var activeMandates = data.mandates.filter(function(m) { return m.status === 'ACTIVE'; }).length;
    var cancelledMandates = data.mandates.filter(function(m) { return m.status === 'CANCELLED'; }).length;
    console.log("Active mandates: " + activeMandates);
    console.log("Cancelled mandates: " + cancelledMandates);

    // Validate schema completeness
    var sampleTxn = data.transactions[0];
    var requiredTxnFields = ['txnId', 'mandateId', 'bank', 'purpose', 'amount', 'date', 'status'];
    var missingFields = requiredTxnFields.filter(function(f) { return !(f in sampleTxn); });
    if (missingFields.length > 0) {
      console.error("VALIDATION FAILED: Missing fields in transactions: " + missingFields.join(', '));
      process.exit(1);
    }
    console.log("Schema validation: PASSED\n");

    // --- UPLOAD ---
    console.log("Clearing existing collections...");
    await mandatesCollection.deleteMany({});
    await transactionsCollection.deleteMany({});

    console.log("Uploading " + data.mandates.length + " mandates...");
    await mandatesCollection.insertMany(data.mandates);

    console.log("Uploading " + data.transactions.length + " transactions...");
    await transactionsCollection.insertMany(data.transactions);

    // --- CREATE INDEXES ---
    console.log("\nCreating indexes for optimal aggregation performance...");
    await transactionsCollection.createIndex({ status: 1, date: 1 });
    await transactionsCollection.createIndex({ purpose: 1, status: 1 });
    await transactionsCollection.createIndex({ bank: 1, status: 1 });
    await transactionsCollection.createIndex({ failureReason: 1 });
    await mandatesCollection.createIndex({ status: 1 });
    await mandatesCollection.createIndex({ purpose: 1 });
    await mandatesCollection.createIndex({ bank: 1 });
    console.log("Indexes created.");

    // --- VERIFY WITH AGGREGATION ---
    console.log("\n=== VERIFICATION: Running sample aggregation on Atlas ===");
    var pipeline = [
      { $group: { _id: "$status", count: { $sum: 1 }, totalValue: { $sum: "$amount" } } },
      { $sort: { count: -1 } }
    ];
    var results = await transactionsCollection.aggregate(pipeline).toArray();
    console.log("Transaction Summary from Atlas:");
    results.forEach(function(r) {
      console.log("  " + r._id + ": " + r.count + " txns, Total Value: Rs." + r.totalValue.toLocaleString('en-IN'));
    });

    console.log("\nUpload complete! All demo data has been pushed to Atlas.");

  } catch (error) {
    console.error("Error uploading data to Atlas:", error);
  } finally {
    await client.close();
  }
}

uploadData();
