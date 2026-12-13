import { ownValue } from '../engines/activepieces/own-value.ts';
import { extractMustacheTokens } from '../engines/activepieces/mustache-utils.ts';

const BLOCKED = new Set(['__proto__', 'constructor', 'prototype']);
const primitive = v => v === null || ['string','number','boolean'].includes(typeof v);
const fail = message => { throw new Error(message); };
function pathValue(event, path) {
  if (typeof path !== 'string' || path.length > 256) fail('invalid path');
  const parts = path.split('.');
  if (parts.length > 16 || parts.some(p => !/^[A-Za-z0-9_]+$/.test(p) || BLOCKED.has(p))) fail('invalid path');
  return parts.reduce((value,key) => ownValue.read({source:value,key}), event);
}
function render(template, event) {
  if (typeof template !== 'string' || template.length > 4096) fail('invalid template');
  const tokens = extractMustacheTokens(template);
  let output = '', pos = 0;
  for (const {token,inner,index} of tokens) {
    output += template.slice(pos,index);
    const value = pathValue(event,inner.trim());
    if (!primitive(value)) fail('unresolved or non-scalar template value');
    output += String(value);
    pos = index + token.length;
    if (output.length > 8192) fail('output limit');
  }
  output += template.slice(pos);
  if (output.length > 8192) fail('output limit');
  return output;
}
// Pure simulation: no live action dispatch, credentials, network or filesystem writes.
export function simulate(workflow, event) {
  if (!workflow || !event || typeof event !== 'object' || Array.isArray(event)) fail('invalid inputs');
  if (workflow.version !== 1 || typeof workflow.trigger !== 'string' || typeof event.type !== 'string') fail('invalid workflow or trigger');
  if (!Array.isArray(workflow.conditions) || workflow.conditions.length > 32 || !Array.isArray(workflow.actions) || workflow.actions.length > 32) fail('invalid steps');
  for (const c of workflow.conditions) {
    if (!c || c.op !== 'eq' || !primitive(c.value)) fail('unsupported condition');
    pathValue(event,c.path);
  }
  for (const a of workflow.actions) if (!a || a.type !== 'preview' || typeof a.template !== 'string') fail('unsupported action');
  if (workflow.trigger !== event.type) return {status:'skipped',reason:'trigger',outputs:[]};
  if (!workflow.conditions.every(c => pathValue(event,c.path) === c.value)) return {status:'skipped',reason:'condition',outputs:[]};
  return {status:'simulated',outputs:workflow.actions.map(a => render(a.template,event))};
}
