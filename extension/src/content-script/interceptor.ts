/**
 * Intercepts fetch and XHR requests to detect GraphQL operations
 */
import type { GraphQLOperation } from '../shared/types';
import { generateId, isGraphQLRequest } from '../shared/utils';
import { parseGraphQLQuery } from './parser';

/**
 * Install fetch interceptor
 */
function installFetchInterceptor(): void {
  const originalFetch = window.fetch;

  window.fetch = function (...args: Parameters<typeof fetch>): ReturnType<typeof fetch> {
    const [input, init] = args;
    const startTime = performance.now();
    const requestId = generateId();

    // Start the request
    const promise = originalFetch.apply(this, args);

    // Process the response
    promise
      .then(async (response) => {
        try {
          // Clone the response to avoid consuming the body
          const clonedResponse = response.clone();
          const contentType = clonedResponse.headers.get('content-type');

          // Only process JSON responses
          if (!contentType?.includes('application/json')) {
            return;
          }

          // Check if the request body contains GraphQL
          let requestBody: unknown = null;
          if (init?.body) {
            try {
              if (typeof init.body === 'string') {
                requestBody = JSON.parse(init.body);
              }
            } catch {
              // Not JSON, ignore
            }
          }

          if (!isGraphQLRequest(requestBody)) {
            return;
          }

          // Parse the request
          const gqlRequest = requestBody as {
            query: string;
            operationName?: string;
            variables?: Record<string, unknown>;
          };

          const parsed = parseGraphQLQuery(gqlRequest.query);
          const endTime = performance.now();
          const duration = endTime - startTime;

          // Get response body
          const responseBody = await clonedResponse.json();
          const responseText = JSON.stringify(responseBody);

          // Get endpoint URL
          const url = typeof input === 'string' ? input : (input as Request).url;

          const operation: GraphQLOperation = {
            id: requestId,
            timestamp: Date.now(),
            endpoint: url,
            operationName: gqlRequest.operationName || parsed.operationName,
            operationType: parsed.operationType,
            query: gqlRequest.query,
            variables: gqlRequest.variables,
            response: responseBody,
            duration,
            responseSize: new Blob([responseText]).size,
            status: clonedResponse.ok ? 'success' : 'error',
            error: clonedResponse.ok ? undefined : `HTTP ${clonedResponse.status}`,
          };

          // Send to background script
          window.postMessage(
            {
              source: 'netscope-gql-content',
              type: 'GQL_OPERATION',
              payload: operation,
            },
            '*'
          );
        } catch (error) {
          console.warn('[NetScope GQL] Error processing fetch response:', error);
        }
      })
      .catch((error) => {
        console.warn('[NetScope GQL] Fetch error:', error);
      });

    return promise;
  };

  console.log('[NetScope GQL] Fetch interceptor installed');
}

/**
 * Install XHR interceptor
 */
function installXHRInterceptor(): void {
  const OriginalXHR = window.XMLHttpRequest;

  (window as any).XMLHttpRequest = function () {
    const xhr = new OriginalXHR();
    const requestId = generateId();
    let requestBody: string | null = null;
    let startTime = 0;

    // Intercept open
    const originalOpen = xhr.open;
    xhr.open = function (method: string, url: string | URL, async: boolean = true, username?: string | null, password?: string | null) {
      startTime = performance.now();
      return originalOpen.call(this, method, url, async, username, password);
    };

    // Intercept send
    const originalSend = xhr.send;
    xhr.send = function (body?: Document | XMLHttpRequestBodyInit | null) {
      if (typeof body === 'string') {
        requestBody = body;
      }
      return originalSend.call(this, body);
    };

    // Intercept response
    xhr.addEventListener('load', function () {
      try {
        const contentType = xhr.getResponseHeader('content-type');
        if (!contentType?.includes('application/json')) {
          return;
        }

        // Parse request body
        let parsedBody: unknown = null;
        if (requestBody) {
          try {
            parsedBody = JSON.parse(requestBody);
          } catch {
            return;
          }
        }

        if (!isGraphQLRequest(parsedBody)) {
          return;
        }

        const gqlRequest = parsedBody as {
          query: string;
          operationName?: string;
          variables?: Record<string, unknown>;
        };

        const parsed = parseGraphQLQuery(gqlRequest.query);
        const endTime = performance.now();
        const duration = endTime - startTime;

        // Parse response
        let responseBody: unknown = null;
        try {
          responseBody = JSON.parse(xhr.responseText);
        } catch {
          // Not JSON
        }

        const operation: GraphQLOperation = {
          id: requestId,
          timestamp: Date.now(),
          endpoint: xhr.responseURL,
          operationName: gqlRequest.operationName || parsed.operationName,
          operationType: parsed.operationType,
          query: gqlRequest.query,
          variables: gqlRequest.variables,
          response: responseBody,
          duration,
          responseSize: new Blob([xhr.responseText]).size,
          status: xhr.status >= 200 && xhr.status < 300 ? 'success' : 'error',
          error: xhr.status >= 200 && xhr.status < 300 ? undefined : `HTTP ${xhr.status}`,
        };

        // Send to background script
        window.postMessage(
          {
            source: 'netscope-gql-content',
            type: 'GQL_OPERATION',
            payload: operation,
          },
          '*'
        );
      } catch (error) {
        console.warn('[NetScope GQL] Error processing XHR response:', error);
      }
    });

    return xhr;
  };

  console.log('[NetScope GQL] XHR interceptor installed');
}

/**
 * Install all interceptors
 */
export function installInterceptors(): void {
  installFetchInterceptor();
  installXHRInterceptor();
}
