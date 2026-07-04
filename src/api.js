const API_BASE = 'http://localhost:3001/api';

export async function fetchOverview() {
  const res = await fetch(API_BASE + '/overview');
  return res.json();
}

export async function fetchMonthlyTrends() {
  const res = await fetch(API_BASE + '/monthly-trends');
  return res.json();
}

export async function fetchFailureAnalysis() {
  const res = await fetch(API_BASE + '/failure-analysis');
  return res.json();
}

export async function fetchBankPerformance() {
  const res = await fetch(API_BASE + '/bank-performance');
  return res.json();
}

export async function fetchPurposeBreakdown() {
  const res = await fetch(API_BASE + '/purpose-breakdown');
  return res.json();
}

export async function fetchFailureByBank() {
  const res = await fetch(API_BASE + '/failure-by-bank');
  return res.json();
}

export async function fetchMandateTrends() {
  const res = await fetch(API_BASE + '/mandate-trends');
  return res.json();
}

export async function fetchHighRiskMandates() {
  const res = await fetch(API_BASE + '/high-risk-mandates');
  return res.json();
}
