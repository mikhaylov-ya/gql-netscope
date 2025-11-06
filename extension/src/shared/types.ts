/**
 * Shared types for NetScope GQL extension
 */

export interface GraphQLOperation {
  id: string;
  timestamp: number;
  endpoint: string;
  operationName: string | null;
  operationType: 'query' | 'mutation' | 'subscription' | 'unknown';
  query: string;
  variables?: Record<string, unknown>;
  response?: unknown;
  duration?: number;
  responseSize?: number;
  status: 'pending' | 'success' | 'error';
  error?: string;
}

export type MessageType =
  | { type: 'GQL_OPERATION'; payload: GraphQLOperation }
  | { type: 'GET_OPERATIONS'; payload?: never }
  | { type: 'OPERATIONS_LIST'; payload: GraphQLOperation[] }
  | { type: 'CLEAR_OPERATIONS'; payload?: never };

export interface ParsedGraphQL {
  operationName: string | null;
  operationType: 'query' | 'mutation' | 'subscription' | 'unknown';
}
