// SDMC tiny template engine — dependency-free, escape-by-default, strict.
//
//   {{ path }}            HTML-escaped value (error if undefined; null renders "")
//   {{{ path }}}          raw value (only for trusted HTML)
//   {{> name }}           include partial (rendered with the current context)
//   {{#each path}}…{{/each}}   loop; inside: this, @index, @number, @first, @last
//   {{#if path}}…{{else}}…{{/if}}   truthy test (empty arrays are falsy; undefined allowed)
//   {{#unless path}}…{{/unless}}
//
// Lookups walk outward through enclosing scopes, so loop bodies can still read
// page/site values such as {{ root }}.

const TOKEN = /\{\{\{\s*([^}]+?)\s*\}\}\}|\{\{\s*([#/>]?)\s*([^}]*?)\s*\}\}/g;

export class TemplateError extends Error {}

function parse(src, name) {
  const root = { type: 'root', children: [] };
  const stack = [root];
  // children list currently receiving nodes (else-branch aware)
  const target = () => {
    const top = stack[stack.length - 1];
    return top.inElse ? top.elseChildren : top.children;
  };
  let last = 0;
  let m;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(src))) {
    if (m.index > last) target().push({ type: 'text', value: src.slice(last, m.index) });
    last = TOKEN.lastIndex;
    if (m[1] !== undefined) {
      target().push({ type: 'var', path: m[1].trim(), raw: true });
      continue;
    }
    const sigil = m[2];
    const body = m[3].trim();
    if (sigil === '>') {
      target().push({ type: 'partial', name: body });
    } else if (sigil === '#') {
      const [kind, ...rest] = body.split(/\s+/);
      if (!['each', 'if', 'unless'].includes(kind)) throw new TemplateError(`${name}: unknown block {{#${kind}}}`);
      const node = { type: kind, path: rest.join(' '), children: [], elseChildren: null, inElse: false };
      target().push(node);
      stack.push(node);
    } else if (sigil === '/') {
      const node = stack.pop();
      if (!node || node.type !== body) throw new TemplateError(`${name}: unexpected {{/${body}}}`);
      delete node.inElse;
    } else if (body === 'else') {
      const node = stack[stack.length - 1];
      if (node.type !== 'if' && node.type !== 'unless') throw new TemplateError(`${name}: {{else}} outside {{#if}}`);
      node.elseChildren = [];
      node.inElse = true;
    } else {
      target().push({ type: 'var', path: body, raw: false });
    }
  }
  if (stack.length !== 1) throw new TemplateError(`${name}: unclosed {{#${stack[stack.length - 1].type}}}`);
  if (last < src.length) root.children.push({ type: 'text', value: src.slice(last) });
  return root;
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ESC[c]);

function lookup(scopes, path, name, strict) {
  const parts = path.split('.');
  if (parts[0] === 'this') {
    // innermost loop item (each-scopes carry the original item under `this`)
    const top = scopes[scopes.length - 1];
    let v = top !== null && typeof top === 'object' && 'this' in top ? top.this : top;
    for (const p of parts.slice(1)) v = v == null ? v : v[p];
    return v;
  }
  for (let i = scopes.length - 1; i >= 0; i--) {
    const scope = scopes[i];
    if (scope !== null && typeof scope === 'object' && parts[0] in scope) {
      let v = scope;
      for (const p of parts) {
        if (v === null || v === undefined) break;
        v = v[p];
      }
      return v;
    }
  }
  if (strict) throw new TemplateError(`${name}: undefined variable "${path}"`);
  return undefined;
}

const truthy = (v) => (Array.isArray(v) ? v.length > 0 : Boolean(v));

export function createEngine({ loadPartial }) {
  const cache = new Map();
  const compile = (src, name) => {
    const key = name + '\0' + src.length + '\0' + src.slice(0, 64);
    if (!cache.has(key)) cache.set(key, parse(src, name));
    return cache.get(key);
  };

  function renderNodes(nodes, scopes, name, depth) {
    let out = '';
    for (const n of nodes) {
      switch (n.type) {
        case 'text': out += n.value; break;
        case 'var': {
          const v = lookup(scopes, n.path, name, true);
          if (v === undefined) throw new TemplateError(`${name}: undefined variable "${n.path}"`);
          if (v === null) break;
          if (typeof v === 'object') throw new TemplateError(`${name}: "${n.path}" is an object, not printable`);
          out += n.raw ? String(v) : escapeHtml(v);
          break;
        }
        case 'partial': {
          if (depth > 20) throw new TemplateError(`${name}: partial recursion too deep`);
          const src = loadPartial(n.name);
          out += renderNodes(compile(src, `partial:${n.name}`).children, scopes, `partial:${n.name}`, depth + 1);
          break;
        }
        case 'if':
        case 'unless': {
          const v = lookup(scopes, n.path, name, false);
          const pass = n.type === 'if' ? truthy(v) : !truthy(v);
          if (pass) out += renderNodes(n.children, scopes, name, depth);
          else if (n.elseChildren) out += renderNodes(n.elseChildren, scopes, name, depth);
          break;
        }
        case 'each': {
          const list = lookup(scopes, n.path, name, true);
          if (list === undefined || list === null) throw new TemplateError(`${name}: #each "${n.path}" is undefined`);
          if (!Array.isArray(list)) throw new TemplateError(`${name}: #each "${n.path}" is not an array`);
          list.forEach((item, i) => {
            const meta = { '@index': i, '@number': i + 1, '@first': i === 0, '@last': i === list.length - 1 };
            const itemScope = item !== null && typeof item === 'object' ? { ...item, ...meta, this: item } : { ...meta, this: item };
            out += renderNodes(n.children, [...scopes, itemScope], name, depth);
          });
          break;
        }
        default: throw new TemplateError(`${name}: bad node ${n.type}`);
      }
    }
    return out;
  }

  return {
    render(src, context, name = 'template') {
      return renderNodes(compile(src, name).children, Array.isArray(context) ? context : [context], name, 0);
    },
  };
}

// Front-matter: a leading <!--@page { JSON } --> block.
export function splitFrontMatter(src, name) {
  const m = src.match(/^\s*<!--@page\s*([\s\S]*?)-->\s*/);
  if (!m) return { meta: {}, body: src };
  try {
    return { meta: JSON.parse(m[1]), body: src.slice(m[0].length) };
  } catch (e) {
    throw new TemplateError(`${name}: invalid front-matter JSON — ${e.message}`);
  }
}
