/**
 * Content script entry point
 * Runs in the context of web pages to intercept GraphQL requests
 */
import { installInterceptors } from './interceptor';

// Install interceptors as early as possible
installInterceptors();

// Forward messages from page to background script
window.addEventListener('message', (event) => {
  // Only accept messages from the same window
  if (event.source !== window) return;

  // Only accept messages from our interceptor
  if (event.data?.source !== 'netscope-gql-content') return;

  // Forward to background script
  chrome.runtime.sendMessage({
    type: event.data.type,
    payload: event.data.payload,
  });
});

console.log('[NetScope GQL] Content script loaded');
