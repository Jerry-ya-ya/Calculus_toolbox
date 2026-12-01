export type MathGraphDirection = 'center' | 'dependency' | 'application' | 'other';

export interface MathSymbolDefinition {
  symbol: string;
  latex: string;
  description: string;
}

export interface MathVisualizationDefinition {
  type: 'derivative-tangent' | 'epsilon-delta-search' | 'uniform-continuity';
  caption: string;
}

export interface MathKnowledgeNode {
  id: string;
  title: string;
  category: string;
  definition: string;
  latex: string;
  rigorousDefinition?: string;
  rigorousLatex?: string;
  simpleExplanation: string;
  symbolDefinitions: MathSymbolDefinition[];
  visualization?: MathVisualizationDefinition;
}

export interface MathKnowledgeEdge {
  id: string;
  source: string;
  target: string;
  relation: string;
  kind: 'expansion' | 'prerequisite' | 'implication' | 'conditional' | 'foundation';
  explanation?: string;
  counterexample?: string;
}

export interface MathKnowledgeDataset {
  version: number;
  defaultCenter: string;
  nodes: MathKnowledgeNode[];
  edges: MathKnowledgeEdge[];
}

export interface LocalMathNode extends MathKnowledgeNode {
  graphDirection: MathGraphDirection;
  graphDepth: number;
}

export interface LocalMathGraph {
  centerId: string;
  nodes: LocalMathNode[];
  edges: MathKnowledgeEdge[];
}
