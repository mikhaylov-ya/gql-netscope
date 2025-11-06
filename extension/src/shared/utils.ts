/**
 * Utility functions
 */

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

export function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  const time = date.toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const ms = date.getMilliseconds().toString().padStart(3, '0');
  return `${time}.${ms}`;
}

export function formatDuration(duration?: number): string {
  if (!duration) return '-';
  if (duration < 1) return `${(duration * 1000).toFixed(2)}µs`;
  if (duration < 1000) return `${duration.toFixed(2)}ms`;
  return `${(duration / 1000).toFixed(2)}s`;
}

export function formatBytes(bytes?: number): string {
  if (!bytes) return '-';
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)}MB`;
}

export function isGraphQLRequest(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false;
  return 'query' in body || 'operationName' in body;
}
