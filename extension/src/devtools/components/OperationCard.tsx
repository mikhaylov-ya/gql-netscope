/**
 * Individual operation card
 */
import type { GraphQLOperation } from '../../shared/types';
import { formatTimestamp, formatDuration, formatBytes } from '../../shared/utils';
import { useState } from 'preact/hooks';

interface OperationCardProps {
  operation: GraphQLOperation;
  isSelected: boolean;
  onSelect: () => void;
}

export function OperationCard({ operation, isSelected, onSelect }: OperationCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const typeColor = {
    query: '#4ec9b0',
    mutation: '#ce9178',
    subscription: '#dcdcaa',
    unknown: '#888',
  }[operation.operationType];

  const statusColor = {
    success: '#4ec9b0',
    error: '#f48771',
    pending: '#dcdcaa',
  }[operation.status];

  const handleClick = () => {
    setIsExpanded(!isExpanded);
    onSelect();
  };

  return (
    <div
      style={{
        ...styles.card,
        ...(isSelected ? styles.cardSelected : {}),
      }}
      onClick={handleClick}
    >
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.leftHeader}>
          <span style={{ ...styles.type, color: typeColor }}>
            {operation.operationType.toUpperCase()}
          </span>
          <span style={styles.name}>
            {operation.operationName || '<unnamed>'}
          </span>
          <span style={{ ...styles.status, color: statusColor }}>
            ●
          </span>
        </div>
        <div style={styles.rightHeader}>
          <span style={styles.timestamp}>
            {formatTimestamp(operation.timestamp)}
          </span>
        </div>
      </div>

      {/* Metadata */}
      <div style={styles.metadata}>
        <span style={styles.metadataItem}>
          ⏱️ {formatDuration(operation.duration)}
        </span>
        <span style={styles.metadataItem}>
          📦 {formatBytes(operation.responseSize)}
        </span>
        <span style={styles.metadataItem} title={operation.endpoint}>
          🔗 {new URL(operation.endpoint).pathname}
        </span>
      </div>

      {/* Expanded content */}
      {isExpanded && (
        <div style={styles.expanded}>
          <div style={styles.section}>
            <div style={styles.sectionTitle}>Query:</div>
            <pre style={styles.code}>{operation.query}</pre>
          </div>

          {operation.variables && Object.keys(operation.variables).length > 0 && (
            <div style={styles.section}>
              <div style={styles.sectionTitle}>Variables:</div>
              <pre style={styles.code}>
                {JSON.stringify(operation.variables, null, 2)}
              </pre>
            </div>
          )}

          {operation.response && (
            <div style={styles.section}>
              <div style={styles.sectionTitle}>Response:</div>
              <pre style={styles.code}>
                {JSON.stringify(operation.response, null, 2)}
              </pre>
            </div>
          )}

          {operation.error && (
            <div style={styles.section}>
              <div style={styles.sectionTitle}>Error:</div>
              <div style={styles.error}>{operation.error}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const styles = {
  card: {
    background: '#252525',
    border: '1px solid #333',
    borderRadius: '4px',
    marginBottom: '8px',
    padding: '8px 12px',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  cardSelected: {
    borderColor: '#007acc',
    background: '#2a2a2a',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '6px',
  },
  leftHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  type: {
    fontWeight: 600,
    fontSize: '11px',
    letterSpacing: '0.5px',
  },
  name: {
    fontWeight: 500,
    fontSize: '13px',
  },
  status: {
    fontSize: '8px',
  },
  rightHeader: {
    display: 'flex',
    alignItems: 'center',
  },
  timestamp: {
    fontSize: '11px',
    color: '#888',
    fontFamily: 'monospace',
  },
  metadata: {
    display: 'flex',
    gap: '12px',
    fontSize: '11px',
    color: '#888',
  },
  metadataItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
  },
  expanded: {
    marginTop: '12px',
    paddingTop: '12px',
    borderTop: '1px solid #333',
  },
  section: {
    marginBottom: '12px',
  },
  sectionTitle: {
    fontSize: '11px',
    fontWeight: 600,
    color: '#888',
    marginBottom: '6px',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px',
  },
  code: {
    background: '#1e1e1e',
    border: '1px solid #333',
    borderRadius: '3px',
    padding: '8px',
    fontSize: '11px',
    fontFamily: 'monospace',
    color: '#d4d4d4',
    overflow: 'auto',
    maxHeight: '300px',
    margin: 0,
  },
  error: {
    color: '#f48771',
    fontSize: '12px',
    padding: '8px',
    background: '#3d1f1f',
    borderRadius: '3px',
    border: '1px solid #5a2a2a',
  },
};
