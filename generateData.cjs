const fs = require('fs');

const NUM_MANDATES = 1500;
const NUM_TRANSACTIONS = 5500;

const banks = ['HDFC', 'SBI', 'ICICI', 'Axis', 'Kotak', 'PNB', 'BoB'];
const purposes = ['EMI', 'Mutual Fund SIP', 'Insurance Premium', 'Utility Bills', 'Subscription'];
const failureReasons = ['Insufficient Funds', 'Account Blocked', 'Mandate Expired', 'Bank Server Down', 'Technical Error'];

function getRandomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getRandomDate(start, end) {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

const mandates = [];
for (let i = 1; i <= NUM_MANDATES; i++) {
  const purpose = getRandomItem(purposes);
  let amount;
  if (purpose === 'EMI') amount = Math.floor(Math.random() * 40000) + 2000;
  else if (purpose === 'Mutual Fund SIP') amount = Math.floor(Math.random() * 20000) + 500;
  else if (purpose === 'Insurance Premium') amount = Math.floor(Math.random() * 50000) + 1000;
  else amount = Math.floor(Math.random() * 5000) + 200;

  mandates.push({
    mandateId: `MND${10000 + i}`,
    bank: getRandomItem(banks),
    purpose: purpose,
    amount: amount,
    status: Math.random() > 0.05 ? 'ACTIVE' : 'CANCELLED',
    createdAt: getRandomDate(new Date(2025, 0, 1), new Date(2026, 6, 1)).toISOString()
  });
}

const transactions = [];
for (let i = 1; i <= NUM_TRANSACTIONS; i++) {
  const mandate = getRandomItem(mandates);
  const isSuccess = Math.random() > 0.15;
  
  let status, failureReason = null;
  if (isSuccess) {
    status = 'SUCCESS';
  } else {
    status = 'FAILED';
    const rand = Math.random();
    if (rand < 0.65) failureReason = 'Insufficient Funds';
    else if (rand < 0.80) failureReason = 'Account Blocked';
    else if (rand < 0.92) failureReason = 'Mandate Expired';
    else failureReason = getRandomItem(failureReasons);
  }

  transactions.push({
    txnId: `TXN${100000 + i}`,
    mandateId: mandate.mandateId,
    bank: mandate.bank,
    purpose: mandate.purpose,
    amount: mandate.amount,
    date: getRandomDate(new Date(2026, 0, 1), new Date(2026, 6, 1)).toISOString(),
    status: status,
    failureReason: failureReason
  });
}

const data = {
  mandates,
  transactions
};

fs.writeFileSync('src/mockData.json', JSON.stringify(data, null, 2));
console.log(`Successfully generated ${NUM_MANDATES} mandates and ${NUM_TRANSACTIONS} transactions in src/mockData.json`);
