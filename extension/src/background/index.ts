/**
 * Background service worker (Manifest V3)
 * Handles communication between content scripts and DevTools
 */
import type { GraphQLOperation, MessageType } from '../shared/types';

// In-memory storage for operations (per tab)
const operationsByTab = new Map<number, GraphQLOperation[]>();

// Connected DevTools ports (per tab)
const devtoolsPorts = new Map<number, chrome.runtime.Port>();

/**
 * Get operations for a specific tab
 */
function getOperations(tabId: number): GraphQLOperation[] {
  if (!operationsByTab.has(tabId)) {
    operationsByTab.set(tabId, []);
  }
  return operationsByTab.get(tabId)!;
}

/**
 * Add operation for a specific tab
 */
function addOperation(tabId: number, operation: GraphQLOperation): void {
  const operations = getOperations(tabId);
  operations.push(operation);

  // Notify DevTools if connected
  const port = devtoolsPorts.get(tabId);
  if (port) {
    try {
      port.postMessage({
        type: 'GQL_OPERATION',
        payload: operation,
      } as MessageType);
    } catch (error) {
      console.warn('[NetScope GQL] Failed to send to DevTools:', error);
      // Port might be disconnected
      devtoolsPorts.delete(tabId);
    }
  }
}

/**
 * Clear operations for a specific tab
 */
function clearOperations(tabId: number): void {
  operationsByTab.set(tabId, []);

  // Notify DevTools if connected
  const port = devtoolsPorts.get(tabId);
  if (port) {
    try {
      port.postMessage({
        type: 'OPERATIONS_LIST',
        payload: [],
      } as MessageType);
    } catch (error) {
      console.warn('[NetScope GQL] Failed to send to DevTools:', error);
      devtoolsPorts.delete(tabId);
    }
  }
}

/**
 * Handle messages from content scripts
 */
chrome.runtime.onMessage.addListener((message: MessageType, sender) => {
  const tabId = sender.tab?.id;
  if (!tabId) return;

  switch (message.type) {
    case 'GQL_OPERATION':
      addOperation(tabId, message.payload);
      break;
  }
});

/**
 * Handle connections from DevTools
 */
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'devtools') return;

  console.log('[NetScope GQL] DevTools connected');

  // Get tabId from the first message
  let tabId: number | null = null;

  port.onMessage.addListener((message: MessageType & { tabId?: number }) => {
    // First message should include tabId
    if (tabId === null && message.tabId !== undefined) {
      tabId = message.tabId;
      devtoolsPorts.set(tabId, port);
      console.log(`[NetScope GQL] DevTools registered for tab ${tabId}`);
    }

    if (tabId === null) return;

    switch (message.type) {
      case 'GET_OPERATIONS':
        // Send all operations for this tab
        port.postMessage({
          type: 'OPERATIONS_LIST',
          payload: getOperations(tabId),
        } as MessageType);
        break;

      case 'CLEAR_OPERATIONS':
        clearOperations(tabId);
        break;
    }
  });

  port.onDisconnect.addListener(() => {
    if (tabId !== null) {
      devtoolsPorts.delete(tabId);
      console.log(`[NetScope GQL] DevTools disconnected for tab ${tabId}`);
    }
  });
});

/**
 * Clean up operations when tab is closed
 */
chrome.tabs.onRemoved.addListener((tabId) => {
  operationsByTab.delete(tabId);
  devtoolsPorts.delete(tabId);
});

console.log('[NetScope GQL] Background service worker started');
