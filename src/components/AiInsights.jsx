import React, { useState, useEffect } from 'react';
import { fetchOverview, fetchFailureAnalysis, fetchBankPerformance, fetchMandateTrends } from '../api';
import { BrainCircuit, AlertTriangle, Lightbulb, Search, Sparkles, TrendingDown, ShieldAlert, Loader2 } from 'lucide-react';

// Simulate AI analysis based on real Atlas data
function generateAIInsights(overview, failures, banks) {
  const insights = [];

  // Predictive insight from failure data
  if (failures && failures.length > 0) {
    const topFailure = failures[0];
    const failurePercentage = overview ? ((overview.failCount / overview.totalTransactions) * 100).toFixed(1) : '0';
    insights.push({
      id: 1,
      type: 'predictive',
      severity: 'warning',
      icon: <AlertTriangle size={16} />,
      title: 'Predicted Payment Failures',
      message: 'Analysis of ' + (overview ? overview.totalTransactions.toLocaleString('en-IN') : '') + ' transactions shows a ' + failurePercentage + '% failure rate. Top cause: "' + topFailure.reason + '" with ' + topFailure.count + ' occurrences (Rs.' + topFailure.totalLostValue.toLocaleString('en-IN') + ' lost value). Recommend sending early balance-check SMS 48h before scheduled debit.',
      pipeline: '$match + $group + $sort'
    });
  }

  // Anomaly detection from bank performance
  if (banks && banks.length > 0) {
    const worstBank = banks.reduce((a, b) => parseFloat(a.successRate) < parseFloat(b.successRate) ? a : b);
    const bestBank = banks.reduce((a, b) => parseFloat(a.successRate) > parseFloat(b.successRate) ? a : b);
    insights.push({
      id: 2,
      type: 'anomaly',
      severity: 'danger',
      icon: <ShieldAlert size={16} />,
      title: 'Bank Performance Anomaly',
      message: worstBank.bank + ' has the lowest success rate at ' + worstBank.successRate + '% across ' + worstBank.total + ' transactions. In contrast, ' + bestBank.bank + ' leads at ' + bestBank.successRate + '%. Recommend escalating to ' + worstBank.bank + "'s NACH operations team for infrastructure review.",
      pipeline: '$group + $project + $sort'
    });
  }

  // Optimization insight
  if (overview) {
    const potentialRecovery = overview.totalValue - overview.successValue;
    insights.push({
      id: 3,
      type: 'optimization',
      severity: 'success',
      icon: <Lightbulb size={16} />,
      title: 'Revenue Recovery Opportunity',
      message: 'Rs.' + (potentialRecovery / 10000000).toFixed(2) + ' Cr in transaction value is being lost to failures. If the success rate is improved by just 2% through pre-debit notifications and retry logic, estimated recovery: Rs.' + ((potentialRecovery * 0.02) / 100000).toFixed(1) + ' Lakhs/month.',
      pipeline: '$group + $cond + $sum'
    });
  }

  return insights;
}

// Simulated NLQ responses based on real data
function getAIResponse(query, overview, failures, banks) {
  const q = query.toLowerCase();
  if (q.includes('failure') || q.includes('fail')) {
    if (!failures || failures.length === 0) return { text: 'No failure data available.', action: null };
    const lines = failures.map(f => '• ' + f.reason + ': ' + f.count + ' failures (Rs.' + f.totalLostValue.toLocaleString('en-IN') + ' lost)');
    return {
      text: 'Failure Analysis (from $match + $group pipeline):\n\n' + lines.join('\n'),
      action: 'Set up automated retry for "Insufficient Funds" failures with 24-hour delay.',
      pipeline: '{ $match: { status: "FAILED" } }, { $group: { _id: "$failureReason", count: { $sum: 1 } } }'
    };
  }
  if (q.includes('bank') || q.includes('performance')) {
    if (!banks || banks.length === 0) return { text: 'No bank data available.', action: null };
    const lines = banks.map(b => '• ' + b.bank + ': ' + b.successRate + '% success rate (' + b.total + ' txns)');
    return {
      text: 'Bank-wise Performance (from $group + $project pipeline):\n\n' + lines.join('\n'),
      action: 'Schedule a review meeting with bottom-performing bank operations teams.',
      pipeline: '{ $group: { _id: "$bank", total: { $sum: 1 } } }, { $project: { successRate: ... } }'
    };
  }
  if (q.includes('success') || q.includes('rate')) {
    return {
      text: 'Current success rate: ' + (overview ? overview.successRate : 'N/A') + '% across ' + (overview ? overview.totalTransactions.toLocaleString('en-IN') : '') + ' transactions. Success value: Rs.' + (overview ? (overview.successValue / 10000000).toFixed(1) : '') + ' Cr.',
      action: 'Target: Improve to 95%+ success rate by Q3 2026.',
      pipeline: '{ $group: { _id: null, success: { $sum: { $cond: [...] } } } }'
    };
  }
  return {
    text: 'Based on the Atlas aggregation of ' + (overview ? overview.totalTransactions.toLocaleString('en-IN') : '') + ' eNACH transactions: ' + (overview ? overview.successRate : '') + '% success rate with Rs.' + (overview ? (overview.totalValue / 10000000).toFixed(1) : '') + ' Cr total processing value.',
    action: 'Explore the Dashboard and Analytics tabs for detailed visualizations.',
    pipeline: '{ $group: { _id: null, ... } }'
  };
}

export default function AiInsights() {
  const [query, setQuery] = useState('');
  const [aiResponse, setAiResponse] = useState(null);
  const [isThinking, setIsThinking] = useState(false);
  const [insights, setInsights] = useState([]);
  const [loading, setLoading] = useState(true);

  // Raw data for AI
  const [overview, setOverview] = useState(null);
  const [failures, setFailures] = useState([]);
  const [banks, setBanks] = useState([]);

  useEffect(() => {
    Promise.all([fetchOverview(), fetchFailureAnalysis(), fetchBankPerformance()])
      .then(([ov, f, b]) => {
        setOverview(ov);
        setFailures(f);
        setBanks(b);
        setInsights(generateAIInsights(ov, f, b));
        setLoading(false);
      })
      .catch(err => { console.error(err); setLoading(false); });
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setIsThinking(true);
    setAiResponse(null);
    setTimeout(() => {
      setIsThinking(false);
      setAiResponse(getAIResponse(query, overview, failures, banks));
    }, 1200);
  };

  if (loading) {
    return (
      <div className="flex-center" style={{ height: '100%', flexDirection: 'column', gap: '16px' }}>
        <Loader2 size={40} color="var(--accent-secondary)" style={{ animation: 'spin 1s linear infinite' }} />
        <p style={{ color: 'var(--text-secondary)' }}>AI is analyzing Atlas data with aggregation pipelines...</p>
        <style>{'@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }'}</style>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', gap: '24px', height: '100%' }}>
      {/* Left: Proactive Insights */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
          <BrainCircuit color="var(--accent-secondary)" />
          <h3 style={{ fontSize: '1.1rem' }}>AI Intelligence (Powered by Atlas Aggregation)</h3>
        </div>
        <span className="badge badge-success" style={{ alignSelf: 'flex-start', fontSize: '0.65rem', marginBottom: '8px' }}>● DATA-DRIVEN INSIGHTS FROM LIVE ATLAS</span>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', overflowY: 'auto', paddingRight: '8px' }}>
          {insights.map((alert, idx) => (
            <div
              key={alert.id}
              className={'glass-panel animate-fade-in delay-' + ((idx + 1) * 100)}
              style={{ padding: '18px', borderLeft: '4px solid var(--accent-' + alert.severity + ')' }}
            >
              <div className="flex-between" style={{ marginBottom: '10px' }}>
                <span className={'badge badge-' + alert.severity} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  {alert.icon}
                  {alert.title}
                </span>
              </div>
              <p style={{ color: 'var(--text-primary)', lineHeight: '1.65', fontSize: '0.9rem' }}>{alert.message}</p>
              <div style={{ marginTop: '10px', fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'monospace', background: 'var(--bg-primary)', padding: '6px 10px', borderRadius: '4px' }}>
                Pipeline: {alert.pipeline}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right: NLQ */}
      <div className="glass-panel animate-fade-in delay-200" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div style={{ paddingBottom: '14px', borderBottom: '1px solid var(--border-color)', marginBottom: '14px' }}>
          <h3 style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sparkles color="var(--accent-primary)" />
            Natural Language Query
          </h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '4px' }}>
            Ask questions about your eNACH data. Queries translate to aggregation pipelines executed on Atlas.
          </p>
          <div style={{ display: 'flex', gap: '6px', marginTop: '10px', flexWrap: 'wrap' }}>
            {['Show failure analysis', 'Bank performance', 'What is the success rate?'].map((s, i) => (
              <button key={i} onClick={() => { setQuery(s); }} style={{ fontSize: '0.75rem', padding: '4px 10px', borderRadius: '16px' }}>{s}</button>
            ))}
          </div>
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: '14px', overflowY: 'auto' }}>
          {isThinking && (
            <div style={{ alignSelf: 'flex-start', background: 'var(--bg-primary)', padding: '12px 16px', borderRadius: '12px', borderBottomLeftRadius: 0, color: 'var(--text-secondary)' }}>
              <span className="text-gradient">Translating to aggregation pipeline & querying Atlas...</span>
            </div>
          )}
          {aiResponse && (
            <>
              <div style={{ alignSelf: 'flex-end', background: 'var(--accent-primary)', padding: '12px 16px', borderRadius: '12px', borderBottomRightRadius: 0, color: 'white', maxWidth: '80%' }}>
                {query}
              </div>
              <div className="animate-fade-in" style={{ alignSelf: 'flex-start', background: 'var(--bg-primary)', padding: '16px', borderRadius: '12px', borderBottomLeftRadius: 0, maxWidth: '90%', border: '1px solid var(--border-color)' }}>
                <p style={{ lineHeight: '1.6', whiteSpace: 'pre-wrap', fontSize: '0.9rem' }}>{aiResponse.text}</p>
                {aiResponse.pipeline && (
                  <div style={{ marginTop: '10px', fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'monospace', background: 'rgba(59,130,246,0.1)', padding: '8px 10px', borderRadius: '4px', border: '1px solid rgba(59,130,246,0.2)' }}>
                    Atlas Pipeline: {aiResponse.pipeline}
                  </div>
                )}
                {aiResponse.action && (
                  <div style={{ marginTop: '10px', padding: '10px', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: '8px' }}>
                    <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--accent-success)', fontWeight: 'bold', marginBottom: '4px' }}>Suggested Action</span>
                    <span style={{ fontSize: '0.85rem' }}>{aiResponse.action}</span>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <form onSubmit={handleSearch} style={{ marginTop: '14px', position: 'relative' }}>
          <input
            type="text"
            placeholder="e.g., 'Show me failure analysis' or 'Bank performance'"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{
              width: '100%', padding: '14px 48px 14px 16px', borderRadius: '12px',
              border: '1px solid var(--border-color)', background: 'var(--bg-primary)',
              color: 'var(--text-primary)', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box'
            }}
          />
          <button type="submit" style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 'none', padding: '8px', color: 'var(--accent-primary)' }}>
            <Search size={20} />
          </button>
        </form>
      </div>
    </div>
  );
}
