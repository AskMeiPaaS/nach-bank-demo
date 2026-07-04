export const overviewData = {
  totalMandates: 15420,
  activeValue: "₹45.2 Cr",
  successRate: 92.4,
  riskAlerts: 12
};

export const trendData = [
  { name: 'Jan', registrations: 1200, cancellations: 150 },
  { name: 'Feb', registrations: 1350, cancellations: 180 },
  { name: 'Mar', registrations: 1450, cancellations: 160 },
  { name: 'Apr', registrations: 1700, cancellations: 210 },
  { name: 'May', registrations: 1650, cancellations: 190 },
  { name: 'Jun', registrations: 1900, cancellations: 230 },
  { name: 'Jul', registrations: 2100, cancellations: 250 }
];

export const failureReasons = [
  { name: 'Insufficient Funds', value: 65, color: '#ef4444' },
  { name: 'Account Blocked', value: 15, color: '#f59e0b' },
  { name: 'Mandate Expired', value: 12, color: '#8b5cf6' },
  { name: 'Bank Server Down', value: 8, color: '#64748b' }
];

export const purposeSplit = [
  { name: 'EMI', value: 45 },
  { name: 'Mutual Fund SIP', value: 30 },
  { name: 'Insurance Premium', value: 15 },
  { name: 'Utility Bills', value: 10 }
];

export const recentAlerts = [
  {
    id: 1,
    type: 'predictive',
    severity: 'warning',
    message: "Based on historical data, 12% of upcoming EMIs next week are at risk of failure due to insufficient funds. Recommend sending early SMS nudges.",
    time: "2 hours ago"
  },
  {
    id: 2,
    type: 'anomaly',
    severity: 'danger',
    message: "Unusual spike (3x normal) in mandate rejections for 'Utility Bills' detected from HDFC accounts in the last 48 hours.",
    time: "5 hours ago"
  },
  {
    id: 3,
    type: 'insight',
    severity: 'success',
    message: "SIP registration rate has increased by 15% this month following the new marketing campaign.",
    time: "1 day ago"
  }
];

// Mocking a MongoDB Aggregation Pipeline output
export const mockAggregationCode = `
// MongoDB Aggregation Pipeline: 
// Failure reasons by frequency

db.transactions.aggregate([
  {
    $match: {
      status: "FAILED",
      date: { $gte: ISODate("2026-06-01T00:00:00Z") }
    }
  },
  {
    $group: {
      _id: "$failureReason",
      count: { $sum: 1 },
      totalValue: { $sum: "$amount" }
    }
  },
  {
    $project: {
      reason: "$_id",
      percentage: {
        $multiply: [
          { $divide: ["$count", 15420] }, 100
        ]
      }
    }
  },
  {
    $sort: { count: -1 }
  }
]);
`;
