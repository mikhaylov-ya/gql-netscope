/**
 * Toolbar component with filter and actions
 */
import { useStore } from '../store';
import type { MessageType } from '../../shared/types';

export function Toolbar() {
  const filterText = useStore((state) => state.filterText);
  const setFilterText = useStore((state) => state.setFilterText);
  const clearOperations = useStore((state) => state.clearOperations);
  const operations = useStore((state) => state.operations);

  const handleClear = () => {
    clearOperations();

    // Notify background to clear storage
    const port = chrome.runtime.connect({ name: 'devtools' });
    const tabId = chrome.devtools.inspectedWindow.tabId;
    port.postMessage({ tabId } as any);
    port.postMessage({ type: 'CLEAR_OPERATIONS' } as MessageType);
  };

  return (
    <div style={styles.toolbar}>
      <div style={styles.leftSection}>
        <span style={styles.title}>GraphQL Operations</span>
        <span style={styles.count}>({operations.length})</span>
      </div>

      <div style={styles.rightSection}>
        <input
          type="text"
          placeholder="Filter by name, type, endpoint..."
          value={filterText}
          onInput={(e) => setFilterText((e.target as HTMLInputElement).value)}
          style={styles.input}
        />
        <button onClick={handleClear} style={styles.button} title="Clear all operations">
          🗑️ Clear
        </button>
      </div>
    </div>
  );
}

const styles = {
  toolbar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 12px',
    borderBottom: '1px solid #333',
    background: '#252525',
    flexShrink: 0,
  },
  leftSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  title: {
    fontWeight: 600,
    fontSize: '13px',
  },
  count: {
    color: '#888',
    fontSize: '12px',
  },
  rightSection: {
    display: 'flex',
    gap: '8px',
    alignItems: 'center',
  },
  input: {
    padding: '4px 8px',
    border: '1px solid #444',
    borderRadius: '3px',
    background: '#1e1e1e',
    color: '#cccccc',
    fontSize: '12px',
    outline: 'none',
    width: '300px',
  },
  button: {
    padding: '4px 12px',
    border: '1px solid #444',
    borderRadius: '3px',
    background: '#2a2a2a',
    color: '#cccccc',
    fontSize: '12px',
    cursor: 'pointer',
    outline: 'none',
  },
};
