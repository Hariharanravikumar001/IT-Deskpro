import type { CMDBRelationship } from '../../../../shared/src/types';

export interface ImpactAnalysisResult {
  root_node_id: string;
  direct_dependents: CMDBRelationship[];
  downstream_nodes: Array<{ id: string; label: string; type: string; depth: number; criticality: string }>;
  blast_radius_score: number;
}

export function analyzeCmdbBlastRadius(
  nodeId: string,
  relationships: CMDBRelationship[]
): ImpactAnalysisResult {
  const direct = relationships.filter((r) => r.target_id === nodeId || r.source_id === nodeId);
  const visited = new Set<string>([nodeId]);
  const downstream: ImpactAnalysisResult['downstream_nodes'] = [];
  const queue: Array<{ id: string; depth: number }> = [{ id: nodeId, depth: 0 }];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.depth >= 4) continue;
    const dependents = relationships.filter((r) => r.target_id === current.id);
    for (const edge of dependents) {
      if (visited.has(edge.source_id)) continue;
      visited.add(edge.source_id);
      downstream.push({
        id: edge.source_id,
        label: edge.source_label,
        type: edge.source_type,
        depth: current.depth + 1,
        criticality: edge.criticality,
      });
      queue.push({ id: edge.source_id, depth: current.depth + 1 });
    }
  }

  const weight = { high: 3, medium: 2, low: 1 } as Record<string, number>;
  const score = downstream.reduce((acc, n) => acc + (weight[n.criticality] ?? 1), 0);

  return {
    root_node_id: nodeId,
    direct_dependents: direct,
    downstream_nodes: downstream,
    blast_radius_score: score,
  };
}
