/**
 * List of GraphQL operations
 */
import { useStore } from '../store';
import { OperationCard } from './OperationCard';

export function OperationList() {
  const filteredOperations = useStore((state) => state.filteredOperations());
  const selectedOperationId = useStore((state) => state.selectedOperationId);
  const selectOperation = useStore((state) => state.selectOperation);

  if (filteredOperations.length === 0) {
    return (
      <div style={styles.empty}>
        <div style={styles.emptyIcon}>📊</div>
        <div style={styles.emptyText}>No GraphQL operations captured yet</div>
        <div style={styles.emptyHint}>
          Navigate to a page that uses GraphQL to see operations here
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.list}>
        {filteredOperations.map((operation) => (
          <OperationCard
            key={operation.id}
            operation={operation}
            isSelected={operation.id === selectedOperationId}
            onSelect={() => selectOperation(operation.id)}
          />
        ))}
      </div>
    </div>
  );
}

const styles = {
  container: {
    flex: 1,
    overflow: 'auto',
    background: '#1e1e1e',
  },
  list: {
    padding: '8px',
  },
  empty: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    color: '#888',
    padding: '40px',
    textAlign: 'center' as const,
  },
  emptyIcon: {
    fontSize: '48px',
    marginBottom: '16px',
  },
  emptyText: {
    fontSize: '16px',
    fontWeight: 500,
    marginBottom: '8px',
  },
  emptyHint: {
    fontSize: '13px',
    color: '#666',
  },
};
