import React, { useMemo } from 'react';
import { useProject } from '../store';
import { analyzeProject, type HealthSeverity } from '../lib/projectHealth';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const LABELS: Record<HealthSeverity, string> = {
  error: 'Error',
  warning: 'Warning',
  info: 'Info',
};

export function HealthPanel({ onClose }: { onClose: () => void }) {
  const { project, select } = useProject();
  const report = useMemo(() => analyzeProject(project), [project]);
  const errors = report.issues.filter((issue) => issue.severity === 'error').length;
  const warnings = report.issues.filter((issue) => issue.severity === 'warning').length;

  return (
    <div className="health-backdrop" role="presentation" onPointerDown={onClose}>
      <aside
        className="health-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Project health"
        onPointerDown={(event) => event.stopPropagation()}
      >
        <header className="health-head">
          <div>
            <span className="eyebrow">Project health</span>
            <h2>{errors ? `${errors} issue${errors === 1 ? '' : 's'} to fix` : warnings ? `${warnings} warning${warnings === 1 ? '' : 's'}` : 'Ready to play'}</h2>
          </div>
          <button className="tiny-btn" onClick={onClose} title="Close project health">
            ✕
          </button>
        </header>

        <div className="health-stats">
          <div><strong>{report.stats.rooms}</strong><span>rooms</span></div>
          <div><strong>{report.stats.actions}</strong><span>actions</span></div>
          <div><strong>{report.stats.flags}</strong><span>flags</span></div>
          <div><strong>{report.stats.assets}</strong><span>images</span></div>
          <div><strong>{formatBytes(report.stats.projectBytes)}</strong><span>project</span></div>
          <div><strong>{formatBytes(report.stats.assetBytes)}</strong><span>images</span></div>
        </div>

        <div className="health-list">
          {report.issues.length === 0 && (
            <div className="health-empty">
              <strong>No problems found.</strong>
              <p>Rooms, references, flags and assets look consistent.</p>
            </div>
          )}
          {report.issues.map((issue) => (
            <button
              key={issue.id}
              className={`health-issue health-${issue.severity}`}
              onClick={() => {
                if (issue.target) select(issue.target);
                onClose();
              }}
            >
              <span className="health-severity">{LABELS[issue.severity]}</span>
              <span className="health-copy">
                <strong>{issue.title}</strong>
                <small>{issue.detail}</small>
              </span>
              <span className="health-open">Open</span>
            </button>
          ))}
        </div>
        <footer className="health-foot">
          <span>Checks run against the current project. Click an item to jump to it.</span>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>Close</button>
        </footer>
      </aside>
    </div>
  );
}
