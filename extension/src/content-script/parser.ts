/**
 * GraphQL query parser using @0no-co/graphql.web
 */
import { parse, OperationDefinitionNode } from '@0no-co/graphql.web';
import type { ParsedGraphQL } from '../shared/types';

export function parseGraphQLQuery(query: string): ParsedGraphQL {
  try {
    const document = parse(query);

    // Find the first operation definition
    const operation = document.definitions.find(
      (def) => def.kind === 'OperationDefinition'
    ) as OperationDefinitionNode | undefined;

    if (!operation) {
      return {
        operationName: null,
        operationType: 'unknown',
      };
    }

    return {
      operationName: operation.name?.value ?? null,
      operationType: operation.operation || 'unknown',
    };
  } catch (error) {
    console.warn('[NetScope GQL] Failed to parse query:', error);
    return {
      operationName: null,
      operationType: 'unknown',
    };
  }
}
