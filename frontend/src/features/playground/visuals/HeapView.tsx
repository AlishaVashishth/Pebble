import React, { useMemo } from 'react';
import { TreeNodeData, TreeView } from './TreeView';

export interface HeapViewProps {
  items: unknown[];
  highlights?: (string | number)[];
  label?: string;
}

export const HeapView: React.FC<HeapViewProps> = React.memo(
  ({ items, highlights = [], label }) => {
    const nodes: TreeNodeData[] = useMemo(() => {
      return items.map((val, idx) => {
        const leftIdx = 2 * idx + 1;
        const rightIdx = 2 * idx + 2;
        return {
          id: String(idx),
          val: String(val),
          leftId: leftIdx < items.length ? String(leftIdx) : null,
          rightId: rightIdx < items.length ? String(rightIdx) : null,
        };
      });
    }, [items]);

    const currentNodeId =
      highlights.length > 0 ? String(highlights[highlights.length - 1]) : null;

    return (
      <TreeView
        nodes={nodes}
        currentNodeId={currentNodeId}
        highlights={highlights.map(String)}
        label={label || 'Heap (Binary Tree)'}
      />
    );
  }
);
