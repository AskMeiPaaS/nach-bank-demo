import React from 'react';
import { BarChart3, ExternalLink } from 'lucide-react';

const ATLAS_CHARTS_EMBED_URL = import.meta.env.VITE_ATLAS_CHARTS_EMBED_URL || 'XXXXX';

export default function EmbeddedCharts() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', height: '100%' }}>
      <div className="glass-panel animate-fade-in" style={{ padding: '20px' }}>
        <div className="flex-between">
          <div>
            <h3 style={{ fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <BarChart3 color="var(--accent-success)" />
              MongoDB Atlas Charts — Live Embedded Dashboard
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '4px' }}>
              This dashboard is embedded directly from Atlas Charts using an iframe, connected to the <code style={{ color: 'var(--accent-primary)' }}>enach_demo</code> cluster in real-time.
            </p>
          </div>
          <a href="https://www.mongodb.com/products/charts" target="_blank" rel="noopener noreferrer"
            style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--accent-primary)', textDecoration: 'none', fontSize: '0.85rem' }}>
            Atlas Charts Docs <ExternalLink size={14} />
          </a>
        </div>
      </div>

      <div className="glass-panel animate-fade-in delay-100" style={{ flex: 1, padding: 0, overflow: 'hidden' }}>
        {ATLAS_CHARTS_EMBED_URL.includes('XXXXX') ? (
          <div className="flex-center" style={{ height: '100%', flexDirection: 'column', gap: '16px', padding: '40px' }}>
            <BarChart3 size={64} color="var(--text-muted)" strokeWidth={1} />
            <h3 style={{ color: 'var(--text-secondary)', fontWeight: '500' }}>Atlas Charts Embed Placeholder</h3>
            <p style={{ color: 'var(--text-muted)', textAlign: 'center', maxWidth: '500px', lineHeight: '1.6' }}>
              Set the <code style={{ color: 'var(--accent-primary)', background: 'var(--bg-primary)', padding: '2px 6px', borderRadius: '4px' }}>VITE_ATLAS_CHARTS_EMBED_URL</code> environment variable
              in your <code style={{ color: 'var(--accent-primary)', background: 'var(--bg-primary)', padding: '2px 6px', borderRadius: '4px' }}>.env</code> file with
              your actual Atlas Charts dashboard embed URL.
            </p>
            <div style={{ background: 'var(--bg-primary)', borderRadius: '8px', padding: '16px', marginTop: '8px', width: '100%', maxWidth: '520px' }}>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '8px' }}>Steps:</p>
              <ol style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', lineHeight: '2', margin: 0, paddingLeft: '20px' }}>
                <li>Go to <strong>Atlas Charts</strong> → your dashboard</li>
                <li>Click <strong>⋮</strong> → <strong>Embedding</strong></li>
                <li>Enable <strong>Unauthenticated access</strong></li>
                <li>Copy the embed URL and paste it in the <strong>.env</strong> file</li>
              </ol>
            </div>
          </div>
        ) : (
          <iframe
            src={ATLAS_CHARTS_EMBED_URL}
            width="100%"
            height="100%"
            style={{ border: 'none', borderRadius: '16px', background: '#0b0f19' }}
            title="Atlas Charts Embedded Dashboard"
          />
        )}
      </div>
    </div>
  );
}
