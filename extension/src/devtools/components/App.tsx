/**
 * Main App component for DevTools panel
 */
import { useEffect } from 'preact/hooks';
import { useStore } from '../store';
import type { MessageType } from '../../shared/types';
import { Toolbar } from './Toolbar';
import { OperationList } from './OperationList';

// Connect to background script
let port: chrome.runtime.Port | null = null;

function connectToBackground() {
  port = chrome.runtime.connect({ name: 'devtools' });

  // Send tabId on connection
  const tabId = chrome.devtools.inspectedWindow.tabId;
  port.postMessage({ tabId } as any);

  // Request initial operations
  port.postMessage({ type: 'GET_OPERATIONS' } as MessageType);

  // Listen for messages from background
  port.onMessage.addListener((message: MessageType) => {
    switch (message.type) {
      case 'GQL_OPERATION':
        useStore.getState().addOperation(message.payload);
        break;
      case 'OPERATIONS_LIST':
        useStore.getState().setOperations(message.payload);
        break;
    }
  });

  port.onDisconnect.addListener(() => {
    console.log('[NetScope GQL] Disconnected from background');
    port = null;
  });
}

export function App() {
  useEffect(() => {
    connectToBackground();

    return () => {
      port?.disconnect();
    };
  }, []);

  return (
    <div style={styles.container}>
      <Toolbar />
      <OperationList />
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column' as const,
    height: '100%',
    overflow: 'hidden',
  },
};
