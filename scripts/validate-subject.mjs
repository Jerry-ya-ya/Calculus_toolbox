import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const manifest = JSON.parse(await readFile(new URL('../public/subject.json', import.meta.url), 'utf8'));
assert.equal(manifest.schemaVersion, 1);
assert.match(manifest.id, /^[a-z][a-z0-9-]*$/);
assert.ok(manifest.title && manifest.languages.includes(manifest.defaultLanguage));
assert.equal(manifest.dataset, 'data/knowledge.json');
assert.equal(manifest.embedProtocolVersion, 1);

const dataset = JSON.parse(await readFile(new URL('../public/' + manifest.dataset, import.meta.url), 'utf8'));
assert.ok(Number.isInteger(dataset.version) && dataset.version > 0);
assert.ok(Array.isArray(dataset.nodes) && dataset.nodes.length > 0);
assert.ok(Array.isArray(dataset.edges));
const nodes = new Set();
for (const node of dataset.nodes) {
  assert.ok(typeof node.id === 'string' && node.id && !nodes.has(node.id), 'Node IDs must be unique');
  nodes.add(node.id);
  for (const field of ['title', 'category', 'definition', 'latex', 'simpleExplanation']) {
    assert.equal(typeof node[field], 'string', 'Missing node field ' + field);
  }
  if (node.rigorousDefinition !== undefined || node.rigorousLatex !== undefined) {
    assert.ok(typeof node.rigorousDefinition === 'string' && node.rigorousDefinition.length > 0);
    assert.ok(typeof node.rigorousLatex === 'string' && node.rigorousLatex.length > 0);
  }
  assert.ok(Array.isArray(node.symbolDefinitions));
  for (const symbol of node.symbolDefinitions) {
    for (const field of ['symbol', 'latex', 'description']) assert.equal(typeof symbol[field], 'string');
  }
  if (node.visualization) {
    assert.ok(['derivative-tangent', 'epsilon-delta-search', 'uniform-continuity'].includes(node.visualization.type), 'Register new visualization types before using them');
    assert.equal(typeof node.visualization.caption, 'string');
  }
}
assert.ok(nodes.has(dataset.defaultCenter), 'defaultCenter must name an existing node');
const edges = new Set();
for (const edge of dataset.edges) {
  assert.ok(typeof edge.id === 'string' && edge.id && !edges.has(edge.id), 'Edge IDs must be unique');
  edges.add(edge.id);
  assert.ok(nodes.has(edge.source) && nodes.has(edge.target), 'Edge endpoints must exist');
  assert.notEqual(edge.source, edge.target, 'Self-dependencies are unsupported');
  assert.equal(typeof edge.relation, 'string');
  assert.ok(['expansion', 'prerequisite', 'implication', 'conditional', 'foundation'].includes(edge.kind), 'Invalid edge kind');
  if (edge.kind === 'conditional') {
    assert.ok(typeof edge.explanation === 'string' && edge.explanation.length > 0);
    assert.ok(typeof edge.counterexample === 'string' && edge.counterexample.length > 0);
  }
}
console.log('Validated subject metadata and ' + nodes.size + ' knowledge nodes.');
