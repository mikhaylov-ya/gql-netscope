/**
 * Zustand store for DevTools panel state
 */
import { create } from 'zustand';
import type { GraphQLOperation } from '../shared/types';

interface StoreState {
  operations: GraphQLOperation[];
  selectedOperationId: string | null;
  filterText: string;

  // Actions
  addOperation: (operation: GraphQLOperation) => void;
  setOperations: (operations: GraphQLOperation[]) => void;
  selectOperation: (id: string | null) => void;
  setFilterText: (text: string) => void;
  clearOperations: () => void;

  // Computed
  filteredOperations: () => GraphQLOperation[];
  selectedOperation: () => GraphQLOperation | null;
}

export const useStore = create<StoreState>((set, get) => ({
  operations: [],
  selectedOperationId: null,
  filterText: '',

  addOperation: (operation) =>
    set((state) => ({
      operations: [...state.operations, operation],
    })),

  setOperations: (operations) =>
    set({ operations }),

  selectOperation: (id) =>
    set({ selectedOperationId: id }),

  setFilterText: (text) =>
    set({ filterText: text }),

  clearOperations: () =>
    set({ operations: [], selectedOperationId: null }),

  filteredOperations: () => {
    const { operations, filterText } = get();
    if (!filterText) return operations;

    const lower = filterText.toLowerCase();
    return operations.filter((op) => {
      return (
        op.operationName?.toLowerCase().includes(lower) ||
        op.operationType.toLowerCase().includes(lower) ||
        op.endpoint.toLowerCase().includes(lower) ||
        op.query.toLowerCase().includes(lower)
      );
    });
  },

  selectedOperation: () => {
    const { operations, selectedOperationId } = get();
    if (!selectedOperationId) return null;
    return operations.find((op) => op.id === selectedOperationId) || null;
  },
}));
