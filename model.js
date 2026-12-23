/* Datos y reglas del planificador. Sin DOM, para poder probarlo con Node (test.js). */
const TYPES = {
  folder: 'Carpeta', sheet: 'Google Sheets', doc: 'Google Docs', slides: 'Google Slides', form: 'Google Forms',
  pdf: 'PDF', image: 'Imagen', video: 'Vídeo', other: 'Otro archivo', tab: 'Pestaña',
};
const COLORS = ['#F2A600', '#2EA75A', '#5B6CF0', '#E2557F', '#12A3A8', '#EE7431', '#9A5BD8', '#7C8794'];
const FILES = Object.keys(TYPES).filter(t => t !== 'folder' && t !== 'tab');
/* Una carpeta guarda carpetas y archivos; una hoja de cálculo, solo sus pestañas. */
const canHold = (parent, type) => (type === 'tab' ? parent.type === 'sheet' : parent.type === 'folder');
const LEVELS = { drive: 'Todo el Drive', project: 'Dentro de un proyecto' };

/* ---------- Punto de partida: la estructura nueva tal como está hoy ---------- */
const VERSION = 2;
function baseline() {
  const f = (id, name, desc = '', children = [], extra = {}) => ({ id, type: 'folder', name, desc, children, ...extra });
  const a = (id, type, name, desc = '', extra = {}) => ({ id, type, name, desc, children: [], ...extra });
  const B = { stage: 'bidding' }, A = { stage: 'approved' };
  const division = (k, name) => f('d-' + k, name, '', [
    f(`d-${k}-pitch`, '1. PITCH', 'Proyectos en bidding o en espera.', [], { holds: ['bidding'] }),
    f(`d-${k}-active`, '2. ACTIVE', 'Proyectos aprobados, con todas sus carpetas.', [], { holds: ['approved'] }),
    f(`d-${k}-wrap`, '3. WRAP', 'Proyectos terminados y archivados.', [], { holds: ['wrap'] }),
    f(`d-${k}-no`, '4. NO APROBADO', 'Proyectos cancelados.'),
  ]);
  return {
    v: VERSION, author: '', note: '',
    stages: [
      { id: 'bidding', name: 'Bidding', color: COLORS[0], desc: 'Estamos pujando. Solo lo necesario para presupuestar y reservar equipo.' },
      { id: 'approved', name: 'Approved', color: COLORS[1], desc: 'El proyecto está aprobado y empieza la producción.' },
      { id: 'wrap', name: 'Wrap', color: COLORS[2], desc: 'El proyecto ha terminado y se archiva.' },
    ],
    trees: {
      drive: f('d-root', 'PROYECTOS 2026', 'La carpeta principal del Drive.', [
        f('d-master', '00. MASTER', 'Las hojas maestras y las plantillas de las que tira todo lo demás.', [
          a('d-projects', 'sheet', 'HAWAI_PROJECTS', 'Master de proyectos. Desde aquí se crean y cambian de estado.', { children: [
            a('d-tab-projects', 'tab', 'PROJECTS', 'La lista de todos los proyectos.'),
            a('d-tab-pencil', 'tab', 'PENCIL MASTER', 'Master pencil: junta los pencils de todos los proyectos con número de job.'),
            a('d-tab-brands', 'tab', 'BRANDS', 'Clientes, marcas y agencias, con su logo.'),
          ] }),
          a('d-crew', 'sheet', 'HAWAI_CREW', 'Base de datos de crew y proveedores.'),
          a('d-dates', 'sheet', 'HAWAI_KEY_DATES', 'Fechas clave.'),
          a('d-review', 'sheet', '_REVIEW · CREW ROLES', 'Puestos de crew pendientes de revisar.'),
          a('d-log', 'doc', 'HAWAI · SYSTEM LOG', 'Registro de cambios del sistema.'),
          a('d-lib', 'other', 'HAWAI_CREWLIST_LIB', 'Código (Apps Script) que usan todas las crew lists.'),
          f('d-templates', 'TEMPLATES', 'Plantillas que se copian a cada proyecto nuevo.', [
            a('d-t-pencil', 'sheet', 'TEMPLATE_PENCIL', 'Plantilla del pencil de cada proyecto.'),
            a('d-t-crew', 'sheet', 'TEMPLATE_CREWLIST', 'Plantilla de crew list, con una pestaña por día.'),
            a('d-t-cart', 'slides', 'TEMPLATE_CARTELERIA', 'Plantilla de carteles de set, camerinos, etc.'),
            f('d-t-folder', 'CÓDIGO - TÍTULO', 'Carpeta modelo. Lo que lleva se diseña en «Dentro de un proyecto».'),
          ]),
          f('d-logos', 'LOGOS', 'Un logo por cliente, marca o agencia.'),
          f('d-old', 'OLD', 'Archivos sustituidos. Solo consulta.'),
        ]),
        division('nac', '01. NACIONAL'),
        division('ser', '02. SERVICE'),
        a('d-readme', 'doc', 'README · ESTRUCTURA', 'La guía del equipo sobre cómo está organizado el Drive.'),
      ]),
      project: f('p-root', 'CÓDIGO - TÍTULO', 'La carpeta de cada proyecto.', [
        f('p-brief', '0. BRIEF', '', [], B),
        f('p-est', '1. ESTIMATE', '', [f('p-est-aw', 'AWARDED', '', [], B), f('p-est-sent', 'SENT', '', [], B), f('p-est-old', 'Z_OLD', '', [], B)], B),
        f('p-prod', '2. PRODUCCIÓN', '', [
          f('p-arte', 'ARTE', '', [], A),
          f('p-cart', 'CARTELERÍA', '', [a('p-cart-f', 'slides', 'CARTELERÍA CÓDIGO - TÍTULO', 'Carteles del proyecto, con sus logos.', A)], A),
          f('p-cast', 'CASTING', '', [], A),
          f('p-crew', 'CREW & PENCILS', 'El pencil y la crew list del proyecto.', [
            a('p-pencil', 'sheet', 'PENCIL CÓDIGO - TÍTULO', 'Reservas de equipo. Existe desde el bidding.', B),
            a('p-crewlist', 'sheet', 'CREW LIST CÓDIGO - TÍTULO', 'Una pestaña por día. Se crea al aprobarse.', A),
          ], B),
          f('p-loc', 'LOCALIZACIONES', '', [], A), f('p-nda', 'NDA & PRL', '', [], A),
          f('p-sched', 'SCHEDULE & CALLSHEETS', '', [], A), f('p-supp', 'SUPPLIERS', '', [], A),
          f('p-travel', 'TRAVEL & HOTELS', '', [], A), f('p-ward', 'WARDROBE', '', [], A),
        ], B),
        f('p-admin', '3. ADMIN', '', [
          f('p-altas', 'ALTAS', '', [], A), f('p-cierre', 'CIERRE', '', [], A),
          f('p-fact', 'FACTURAS', '', [], A), f('p-caja', 'GASTOS DE CAJA', '', [], A),
        ], A),
        f('p-post', '4. POST', '', [], A),
      ], B),
    },
  };
}

/* Lo que se añadió al punto de partida en la versión 2: entra también en los trabajos empezados antes. */
const ADDED_V2 = ['d-readme', 'd-tab-projects', 'd-tab-pencil', 'd-tab-brands', 'd-review', 'd-lib', 'd-t-folder'];
function migrate(doc) {
  if (doc.v >= VERSION) return doc;
  const base = indexTree(baseline().trees.drive), now = indexTree(doc.trees.drive);
  for (const id of ADDED_V2) {
    const { node, parent } = base.get(id), home = now.get(parent.id);
    if (!now.has(id) && home && canHold(home.node, node.type)) home.node.children.push(node);
  }
  doc.v = VERSION;
  return doc;
}

/* ---------- Árbol ---------- */
const newId = () => 'n-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = o => JSON.parse(JSON.stringify(o));
function walk(node, fn, parent = null, depth = 0) {
  fn(node, parent, depth);
  node.children.forEach(c => walk(c, fn, node, depth + 1));
}
function indexTree(root) {
  const m = new Map();
  walk(root, (node, parent, depth) => m.set(node.id, { node, parent, depth }));
  return m;
}
const contains = (node, id) => node.id === id || node.children.some(c => contains(c, id));
function pathOf(idx, id) {
  const out = [];
  for (let e = idx.get(id); e; e = e.parent && idx.get(e.parent.id)) out.unshift(e.node.name);
  return out;
}
function uniqueName(parent, name) {
  const taken = new Set(parent.children.map(c => c.name));
  if (!taken.has(name)) return name;
  let i = 2;
  while (taken.has(`${name} ${i}`)) i++;
  return `${name} ${i}`;
}
function moveNode(root, id, parentId, index) {
  const idx = indexTree(root), e = idx.get(id), t = idx.get(parentId);
  if (!e || !e.parent || !t || !canHold(t.node, e.node.type) || contains(e.node, parentId)) return false;
  const from = e.parent.children.indexOf(e.node);
  if (index == null) index = t.node.children.length;
  if (e.parent === t.node && from < index) index--;
  if (e.parent === t.node && from === index) return false;
  e.parent.children.splice(from, 1);
  t.node.children.splice(index, 0, e.node);
  return true;
}
function copyNode(node) {
  const c = clone(node);
  walk(c, n => { n.id = newId(); });
  return c;
}

/* ---------- Etapas. Una carpeta guarda la etapa en la que aparece y ya no desaparece. ---------- */
const stageIndex = (doc, id) => Math.max(0, doc.stages.findIndex(s => s.id === id));
/* Nada puede aparecer antes que la carpeta que lo contiene. */
function normalize(doc) {
  doc.trees.project.stage = doc.stages[0].id;
  walk(doc.trees.project, (n, p) => {
    const own = stageIndex(doc, n.stage), min = p ? stageIndex(doc, p.stage) : 0;
    n.stage = doc.stages[Math.max(own, min)].id;
  });
  walk(doc.trees.drive, n => { if (n.holds) n.holds = n.holds.filter(h => doc.stages.some(s => s.id === h)); });
  return doc;
}
/* Cambia la etapa y ajusta lo que depende de ella. Devuelve cuántas carpetas de encima y de dentro cambiaron. */
function setStage(doc, id, stageId) {
  const idx = indexTree(doc.trees.project), e = idx.get(id);
  const to = stageIndex(doc, stageId), old = e.node.stage;
  let above = 0, inside = 0;
  const follow = n => n.children.forEach(c => {
    if (c.stage === old || stageIndex(doc, c.stage) < to) { c.stage = stageId; inside++; follow(c); }
  });
  e.node.stage = stageId;
  follow(e.node);
  for (let p = e.parent; p; p = idx.get(p.id).parent) if (stageIndex(doc, p.stage) > to) { p.stage = stageId; above++; }
  normalize(doc);
  return { above, inside };
}
function removeStage(doc, id) {
  if (doc.stages.length < 2) return null;
  const i = doc.stages.findIndex(s => s.id === id);
  const heir = doc.stages[i + 1] || doc.stages[i - 1];
  walk(doc.trees.project, n => { if (n.stage === id) n.stage = heir.id; });
  doc.stages.splice(i, 1);
  normalize(doc);
  return heir;
}

/* ---------- Qué ha cambiado respecto al punto de partida ---------- */
function diffDoc(doc, base = baseline()) {
  const out = [];
  for (const level of Object.keys(LEVELS)) {
    const was = indexTree(base.trees[level]), now = indexTree(doc.trees[level]);
    const path = (idx, id) => pathOf(idx, id).join(' / ');
    for (const [id, { node, parent }] of now) {
      const o = was.get(id), at = { level, type: node.type, path: path(now, id) };
      if (!o) { out.push({ kind: 'nueva', ...at }); continue; }
      if (o.node.name !== node.name) out.push({ kind: 'renombrada', ...at, before: o.node.name, after: node.name });
      if ((o.parent && o.parent.id) !== (parent && parent.id)) out.push({ kind: 'movida', ...at, before: path(was, id), after: at.path });
      if (o.node.type !== node.type) out.push({ kind: 'cambio-tipo', ...at, before: TYPES[o.node.type], after: TYPES[node.type] });
      if (level === 'project' && parent && o.node.stage !== node.stage) {
        const nm = (d, s) => (d.stages.find(x => x.id === s) || {}).name || s;
        out.push({ kind: 'cambio-etapa', ...at, before: nm(base, o.node.stage), after: nm(doc, node.stage) });
      }
      if (o.node.desc !== node.desc) out.push({ kind: 'explicada', ...at });
    }
    for (const [id, { node }] of was) if (!now.has(id)) out.push({ kind: 'eliminada', level, type: node.type, path: path(was, id) });
  }
  for (const s of doc.stages) {
    const o = base.stages.find(x => x.id === s.id);
    if (!o) out.push({ kind: 'etapa-nueva', after: s.name });
    else if (o.name !== s.name) out.push({ kind: 'etapa-renombrada', before: o.name, after: s.name });
  }
  for (const s of base.stages) if (!doc.stages.some(x => x.id === s.id)) out.push({ kind: 'etapa-eliminada', before: s.name });
  return out;
}

/* ---------- XML ---------- */
const xmlClean = s => String(s).replace(/[^\x09\x0A\x0D\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '');
const esc = s => xmlClean(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/[\r\n\t]/g, c => `&#${c.charCodeAt(0)};`);
function toXML(doc, when = new Date()) {
  const at = o => Object.entries(o).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
  const L = ['<?xml version="1.0" encoding="UTF-8"?>',
    `<estructura${at({ version: VERSION, autor: doc.author, exportado: when.toISOString() })}>`];
  if (doc.note) L.push(`  <comentario>${esc(doc.note)}</comentario>`);
  L.push('  <!-- Una carpeta aparece en la etapa "desde" y sigue existiendo en todas las siguientes. -->', '  <etapas>');
  doc.stages.forEach((s, i) => {
    L.push(`    <etapa${at({ id: s.id, orden: i + 1, nombre: s.name, color: s.color })}>`);
    if (s.desc) L.push(`      <descripcion>${esc(s.desc)}</descripcion>`);
    L.push('    </etapa>');
  });
  L.push('  </etapas>');
  const base = baseline();
  for (const level of Object.keys(LEVELS)) {
    const known = indexTree(base.trees[level]);
    L.push(`  <nivel${at({ id: level, nombre: LEVELS[level] })}>`);
    const emit = (n, pad, parents) => {
      const path = [...parents, n.name], tag = { folder: 'carpeta', tab: 'pestana' }[n.type] || 'archivo', o = { id: n.id, nombre: n.name };
      if (tag === 'archivo') { o.tipo = n.type; o.formato = TYPES[n.type]; }
      if (level === 'project') {
        o.desde = n.stage;
        o.etapas = doc.stages.slice(stageIndex(doc, n.stage)).map(s => s.name).join(', ');
      } else if (n.holds && n.holds.length) o['proyectos-en-etapa'] = n.holds.join(' ');
      o.ruta = path.join(' / ');
      o.origen = known.has(n.id) ? 'original' : 'nueva';
      if (!n.desc && !n.children.length) { L.push(`${pad}<${tag}${at(o)}/>`); return; }
      L.push(`${pad}<${tag}${at(o)}>`);
      if (n.desc) L.push(`${pad}  <descripcion>${esc(n.desc)}</descripcion>`);
      n.children.forEach(c => emit(c, pad + '  ', path));
      L.push(`${pad}</${tag}>`);
    };
    emit(doc.trees[level], '    ', []);
    L.push('  </nivel>');
  }
  L.push('  <cambios>');
  for (const c of diffDoc(doc, base)) L.push(`    <cambio${at({ clase: c.kind, nivel: c.level, tipo: c.type, ruta: c.path, antes: c.before, despues: c.after })}/>`);
  L.push('  </cambios>', '</estructura>', '');
  return L.join('\n');
}
/* Lee un XML exportado. Lanza un Error con texto para la persona si no sirve. */
function fromXML(text) {
  const x = new DOMParser().parseFromString(text, 'application/xml'), root = x.documentElement;
  if (x.querySelector('parsererror') || !root || root.nodeName !== 'estructura') throw new Error('Este archivo no es una estructura exportada desde aquí.');
  const kids = (e, ...tags) => [...e.children].filter(c => tags.includes(c.nodeName));
  const text1 = (e, tag) => { const k = kids(e, tag)[0]; return k ? k.textContent : ''; };
  const stageBox = kids(root, 'etapas')[0], seen = new Set();
  const stages = (stageBox ? kids(stageBox, 'etapa') : []).map((e, i) => ({
    id: e.getAttribute('id') || 's' + i, name: e.getAttribute('nombre') || 'Etapa ' + (i + 1),
    color: /^#[0-9a-f]{6}$/i.test(e.getAttribute('color') || '') ? e.getAttribute('color') : COLORS[i % COLORS.length],
    desc: text1(e, 'descripcion'),
  }));
  if (!stages.length || new Set(stages.map(s => s.id)).size !== stages.length) throw new Error('Al archivo le faltan las etapas o están repetidas.');
  const read = (e, level) => {
    let id = e.getAttribute('id');
    if (!id || seen.has(id)) id = newId();
    seen.add(id);
    const tipo = e.getAttribute('tipo');
    const n = {
      id, type: { carpeta: 'folder', pestana: 'tab' }[e.nodeName] || (FILES.includes(tipo) ? tipo : 'other'),
      name: e.getAttribute('nombre') || 'Sin nombre', desc: text1(e, 'descripcion'), children: [],
    };
    if (level === 'project') n.stage = e.getAttribute('desde');
    else if (e.getAttribute('proyectos-en-etapa')) n.holds = e.getAttribute('proyectos-en-etapa').split(' ');
    if (n.type === 'folder') n.children = kids(e, 'carpeta', 'archivo').map(c => read(c, level));
    else if (n.type === 'sheet') n.children = kids(e, 'pestana').map(c => read(c, level));
    return n;
  };
  const trees = {};
  for (const level of Object.keys(LEVELS)) {
    const box = kids(root, 'nivel').find(e => e.getAttribute('id') === level), top = box && kids(box, 'carpeta')[0];
    if (!top) throw new Error(`Al archivo le falta la parte «${LEVELS[level]}».`);
    trees[level] = read(top, level);
  }
  return normalize(migrate({ v: Number(root.getAttribute('version')) || 1, author: root.getAttribute('autor') || '', note: text1(root, 'comentario'), stages, trees }));
}

if (typeof module !== 'undefined') module.exports = {
  TYPES, FILES, canHold, migrate, COLORS, LEVELS, baseline, walk, indexTree, pathOf, moveNode, copyNode, uniqueName, normalize, setStage, removeStage, stageIndex, diffDoc, toXML, clone,
};
