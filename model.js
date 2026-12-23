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
const VERSION = 4;
function baseline() {
  const f = (id, name, desc = '', children = [], extra = {}) => ({ id, type: 'folder', name, desc, children, ...extra });
  const a = (id, type, name, desc = '', extra = {}) => ({ id, type, name, desc, children: [], ...extra });
  const B = { stage: 'bidding' }, A = { stage: 'approved' };
  const division = (k, name) => f('d-' + k, name, '', [
    f(`d-${k}-pitch`, '1. PITCH', 'Proyectos en bidding o en espera.', [], { holds: ['bidding'] }),
    f(`d-${k}-active`, '2. ACTIVE', 'Proyectos aprobados, con todas sus carpetas.', [], { holds: ['approved'] }),
    f(`d-${k}-wrap`, '3. COMPLETED', 'Proyectos terminados.', [], { holds: ['completed'], today: 'En el Drive la carpeta se llama 3. WRAP.' }),
    f(`d-${k}-no`, '4. NO APROBADO', 'Proyectos cancelados.'),
  ]);
  return {
    v: VERSION, author: '', note: '',
    naming: {
      rules: 'La carpeta de proyecto se llama siempre {CÓDIGO} - {TÍTULO}.\nEl código lo da el panel de proyectos. Nadie lo escribe a mano.\nEl cliente, la marca y la agencia no van en el nombre. La x minúscula, solo para colaboraciones entre marcas.',
      tokens: [
        { id: 't-code', name: 'CÓDIGO', desc: 'P + año + número mientras es puja. Al aprobarse: año + división (10 Service, 20 Nacional) + número.', example: '261030', byStage: { bidding: 'P26-014' } },
        { id: 't-title', name: 'TÍTULO', desc: 'En mayúsculas, 24 caracteres como máximo.', example: 'VERANO EN MADRID', byStage: {} },
        { id: 't-date', name: 'FECHA', desc: 'Año, mes y día, para que se ordenen solas.', example: '20261223', byStage: {} },
        { id: 't-version', name: 'VERSIÓN', desc: 'V1, V2, V3… Nunca «final».', example: 'V1', byStage: {} },
        { id: 't-person', name: 'PERSONA', desc: 'Nombre y apellidos.', example: 'Ana López García', byStage: {} },
        { id: 't-city', name: 'CIUDAD', desc: 'La ciudad del rodaje.', example: 'Madrid', byStage: {} },
      ],
    },
    stages: [
      { id: 'bidding', name: 'Bidding', color: COLORS[0], desc: 'Estamos pujando. Solo lo necesario para presupuestar y reservar equipo.' },
      { id: 'approved', name: 'Approved', color: COLORS[1], desc: 'El proyecto está aprobado y empieza la producción.' },
      { id: 'completed', name: 'Completed', color: COLORS[2], desc: 'El proyecto ha terminado y se queda aquí.' },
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
            f('d-td', 'DECKS', 'Plantillas de presentaciones para cliente y equipo.', [
              a('d-td-studio', 'slides', 'TEMPLATE_STUDIO_DECK', 'Opciones de estudios y platós. Sin precios.', { today: 'No hay plantilla suelta: se genera a partir de un deck de ejemplo.' }),
              a('d-td-loc', 'slides', 'TEMPLATE_LOCATION_DECK', 'Opciones de casas, villas y otras localizaciones.', { today: 'No hay plantilla suelta: se genera a partir de un deck de ejemplo.' }),
              a('d-td-hotel', 'slides', 'TEMPLATE_HOTEL_DECK', 'Opciones de hoteles, con tarifas.', { today: 'En «Mi unidad» de producción, como HAWAI_Hotel_Deck_Template.' }),
              a('d-td-double', 'slides', 'TEMPLATE_BODY_DOUBLE_DECK', 'Propuesta de body doubles y stand-ins.', { today: 'En «Mi unidad» de producción, como HAWAI_Body_Double_Deck_Template.' }),
              a('d-td-city', 'slides', 'TEMPLATE_CITY_GUIDE', 'Restaurantes y guía de la ciudad.', { today: 'No hay plantilla suelta: se parte de la guía de Madrid, en 00. LIBRARY / CITY GUIDES.' }),
              a('d-td-vip', 'slides', 'TEMPLATE_LOCATION_VIP', 'Información de la localización para VIP.', { today: 'En el Drive antiguo, como TEMPLATE Location VIP Information for Shoot.' }),
              a('d-td-green', 'slides', 'TEMPLATE_GREEN_ROOMS', 'Montaje de camerinos y green rooms.', { today: 'En el Drive antiguo, como Green Rooms SET UP.pptx.' }),
            ], { today: 'La carpeta no existe todavía.' }),
            f('d-tb', 'PRESUPUESTO', 'Plantillas de presupuesto.', [
              a('d-tb-est', 'sheet', 'TEMPLATE_ESTIMATE', 'Estimate y bid letter de vídeo.', { today: 'En el Drive antiguo, como 2026 NEW Estimate & Bid Letter VIDEO TEMPLATE.' }),
              a('d-tb-talent', 'sheet', 'TEMPLATE_TALENT_ESTIMATE', 'Presupuesto de talento.', { today: 'En el Drive antiguo, como 2026 TALENT ESTIMATE TEMPLATE.' }),
            ], { today: 'En el Drive antiguo hay una carpeta 00. PLANTILLAS PRESUPUESTO.' }),
            f('d-tp', 'PRODUCCIÓN', 'Plantillas del día a día de producción.', [
              a('d-tp-cast', 'sheet', 'TEMPLATE_CASTING_BREAKDOWN', 'Desglose de casting.', { today: 'En el Drive antiguo, como Casting Breakdown - TEMPLATE PLANTILLA.' }),
              a('d-tp-trans', 'sheet', 'TEMPLATE_TRANSPORT_ORDER', 'Orden de transporte.', { today: 'En el Drive antiguo, como TRANSPORT ORDER HAWAI_TEMPLATE.' }),
              a('d-tp-ward', 'sheet', 'TEMPLATE_WARDROBE_INVENTORY', 'Inventario de vestuario.', { today: 'En el Drive antiguo, como Wardrobe inventory template.' }),
            ], { today: 'La carpeta no existe todavía.' }),
            f('d-tl', 'LEGAL & ADMIN', 'Contratos, altas y gastos.', [
              a('d-tl-nda', 'doc', 'TEMPLATE_NDA', 'Confidencialidad, en inglés.', { today: 'En el Drive antiguo, como HAWAI_CONFIDENTIALITY & NDA (ENG) TEMPLATE.' }),
              a('d-tl-double', 'doc', 'TEMPLATE_BODY_DOUBLE_CONTRACT', 'Contrato de body double.', { today: 'En el Drive antiguo, como BODY DOUBLE TEMPLATE ON SIDE_2026.' }),
              a('d-tl-altas', 'sheet', 'TEMPLATE_ALTAS', 'Cuadro de altas para la gestoría.', { today: 'En el Drive antiguo, en 00. PLANTILLAS ALTAS.' }),
              a('d-tl-pleo', 'sheet', 'TEMPLATE_PLEO', 'Altas, bajas y cambios de tarjetas Pleo.', { today: 'En el Drive antiguo, como PLANTILLA PLEO.' }),
              a('d-tl-cash', 'sheet', 'TEMPLATE_CASH_EXPENSES', 'Gastos de caja por departamento.', { today: 'En el Drive antiguo, como NEW CASH EXPENSES_Plantilla.' }),
            ], { today: 'La carpeta no existe todavía.' }),
            f('d-t-folder', '{CÓDIGO} - {TÍTULO}', 'Carpeta modelo. Lo que lleva se diseña en «Dentro de un proyecto».'),
          ]),
          f('d-logos', 'LOGOS', 'Un logo por cliente, marca o agencia.'),
          f('d-old', 'OLD', 'Archivos sustituidos. Solo consulta.'),
        ]),
        f('d-lib-root', '00. LIBRARY', 'Lo que se reutiliza de un proyecto a otro.', [
          f('d-lib-hotels', 'HOTELS', 'Todos los hoteles ya buscados, con fotos y datos. Una carpeta por hotel.', [], { today: 'En el Drive antiguo, en 00. LIBRARY / HOTELS.' }),
          f('d-lib-city', 'CITY GUIDES', 'Guías de ciudad y restaurantes.', [], { today: 'En el Drive antiguo, en 00. LIBRARY / CITY GUIDES.' }),
        ], { today: 'Existe en el Drive antiguo, pero no en la estructura nueva.' }),
        division('nac', '01. NACIONAL'),
        division('ser', '02. SERVICE'),
        a('d-readme', 'doc', 'README · ESTRUCTURA', 'La guía del equipo sobre cómo está organizado el Drive.'),
      ]),
      project: f('p-root', '{CÓDIGO} - {TÍTULO}', 'La carpeta de cada proyecto.', [
        f('p-brief', '0. BRIEF', '', [], B),
        f('p-est', '1. ESTIMATE', '', [f('p-est-aw', 'AWARDED', '', [], B), f('p-est-sent', 'SENT', '', [], B), f('p-est-old', 'Z_OLD', '', [], B)], B),
        f('p-prod', '2. PRODUCCIÓN', '', [
          f('p-arte', 'ARTE', '', [], A),
          f('p-cart', 'CARTELERÍA', '', [a('p-cart-f', 'slides', 'CARTELERÍA {CÓDIGO} - {TÍTULO}', 'Carteles del proyecto, con sus logos.', A)], A),
          f('p-cast', 'CASTING', '', [a('p-dk-double', 'slides', '{CÓDIGO}_{TÍTULO}_Body_Doubles_HAWAI', 'Propuesta de body doubles y stand-ins.', { ...A, today: 'Sin sitio definido en la estructura nueva.' })], A),
          f('p-crew', 'CREW & PENCILS', 'El pencil y la crew list del proyecto.', [
            a('p-pencil', 'sheet', 'PENCIL {CÓDIGO} - {TÍTULO}', 'Reservas de equipo. Existe desde el bidding.', B),
            a('p-crewlist', 'sheet', 'CREW LIST {CÓDIGO} - {TÍTULO}', 'Una pestaña por día. Se crea al aprobarse.', A),
          ], B),
          f('p-loc', 'LOCALIZACIONES', '', [
            a('p-dk-studio', 'slides', '{CÓDIGO}_{TÍTULO}_Studios_HAWAI', 'Opciones de estudios.', { ...A, today: 'En los proyectos actuales, en 1. PRODUCCIÓN / 3. LOCALIZACIONES.' }),
            a('p-dk-house', 'slides', '{CÓDIGO}_{TÍTULO}_House_Options_HAWAI', 'Opciones de casas y localizaciones.', { ...A, today: 'En los proyectos actuales, en la carpeta LOCALIZACIONES.' }),
          ], A), f('p-nda', 'NDA & PRL', '', [], A),
          f('p-sched', 'SCHEDULE & CALLSHEETS', '', [], A), f('p-supp', 'SUPPLIERS', '', [], A),
          f('p-travel', 'TRAVEL & HOTELS', '', [
            a('p-dk-hotel', 'slides', '{CÓDIGO}_{TÍTULO}_Hotel_Options_HAWAI', 'Opciones de hoteles.', { ...A, today: 'En los proyectos actuales, en la carpeta de hoteles.' }),
            a('p-dk-city', 'slides', 'HAWAI_{CIUDAD}_City_Field_Guide', 'Dónde comer y qué hacer cerca del rodaje.', { ...A, today: 'En 1. PRODUCCIÓN / CITY GUIDE o en 00. LIBRARY / CITY GUIDES.' }),
          ], A), f('p-ward', 'WARDROBE', '', [], A),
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

/* Lo que cada versión añadió al punto de partida: entra también en los trabajos empezados antes. */
const ADDED = {
  2: ['d-readme', 'd-tab-projects', 'd-tab-pencil', 'd-tab-brands', 'd-review', 'd-lib', 'd-t-folder'],
  3: ['d-td', 'd-td-studio', 'd-td-loc', 'd-td-hotel', 'd-td-double', 'd-td-city', 'd-td-vip', 'd-td-green', 'd-tb', 'd-tb-est', 'd-tb-talent',
    'd-tp', 'd-tp-cast', 'd-tp-trans', 'd-tp-ward', 'd-tl', 'd-tl-nda', 'd-tl-double', 'd-tl-altas', 'd-tl-pleo', 'd-tl-cash',
    'd-lib-root', 'd-lib-hotels', 'd-lib-city', 'p-dk-double', 'p-dk-studio', 'p-dk-house', 'p-dk-hotel', 'p-dk-city'],
};
/* Versión 4: la etapa Wrap pasa a ser Completed. Lo que la persona ya había cambiado se respeta. */
function wrapToCompleted(doc, base) {
  const s = doc.stages.find(x => x.id === 'wrap'), done = base.stages.find(x => x.id === 'completed');
  if (s && !doc.stages.some(x => x.id === 'completed')) {
    s.id = 'completed';
    if (s.name === 'Wrap') s.name = done.name;
    if (s.desc === 'El proyecto ha terminado y se archiva.') s.desc = done.desc;
    const swap = id => (id === 'wrap' ? 'completed' : id);
    walk(doc.trees.project, n => { n.stage = swap(n.stage); });
    walk(doc.trees.drive, n => { if (n.holds) n.holds = n.holds.map(swap); });
    for (const t of doc.naming.tokens) if (t.byStage.wrap) { t.byStage.completed = t.byStage.wrap; delete t.byStage.wrap; }
  }
  const was = indexTree(base.trees.drive);
  walk(doc.trees.drive, n => {
    if (!/^d-(nac|ser)-wrap$/.test(n.id)) return;
    const b = was.get(n.id).node;
    if (n.name === '3. WRAP') { n.name = b.name; n.today = b.today; }
    if (n.desc === 'Proyectos terminados y archivados.') n.desc = b.desc;
  });
}
function migrate(doc) {
  const from = doc.v || 1;
  if (from >= VERSION) return doc;
  const base = baseline(), fresh = new Set(Object.entries(ADDED).filter(([v]) => v > from).flatMap(([, ids]) => ids));
  for (const level of Object.keys(LEVELS)) {
    const now = indexTree(doc.trees[level]);
    walk(base.trees[level], (n, p) => {
      const home = p && now.get(p.id);
      if (fresh.has(n.id) && !now.has(n.id) && home && canHold(home.node, n.type)) {
        const add = { ...clone(n), children: [] };
        home.node.children.push(add); now.set(n.id, { node: add, parent: home.node });
      }
      // Hasta la versión 2 las piezas del nombre eran texto normal.
      const mine = now.get(n.id);
      if (from < 3 && mine && mine.node.name === plain(n.name)) mine.node.name = n.name;
    });
  }
  if (!doc.naming) doc.naming = base.naming;
  if (from < 4) wrapToCompleted(doc, base);
  doc.v = VERSION;
  return doc;
}

/* ---------- Nombres. Un nombre puede llevar piezas entre llaves: «PENCIL {CÓDIGO} - {TÍTULO}». ---------- */
const plain = name => name.replace(/\{([^{}]+)\}/g, '$1');
const tokenOf = (doc, name) => doc.naming.tokens.find(t => t.name === name);
/* Parte el nombre en texto y piezas conocidas. */
function nameParts(doc, name) {
  return name.split(/(\{[^{}]+\})/).filter(Boolean).map(s => {
    const t = s[0] === '{' && tokenOf(doc, s.slice(1, -1));
    return t ? { token: t } : { text: s };
  });
}
const hasTokens = (doc, name) => nameParts(doc, name).some(p => p.token);
const tokenValue = (t, stageId) => (stageId && t.byStage[stageId]) || t.example || t.name;
const exampleName = (doc, name, stageId) => nameParts(doc, name).map(p => (p.token ? tokenValue(p.token, stageId) : p.text)).join('');
function eachName(doc, fn) { for (const l of Object.keys(LEVELS)) walk(doc.trees[l], n => { n.name = fn(n.name); }); doc.naming.rules = fn(doc.naming.rules); }
function renameToken(doc, id, raw) {
  const t = doc.naming.tokens.find(x => x.id === id), name = raw.replace(/[{}]/g, '').trim().toUpperCase();
  if (!name || name === t.name || tokenOf(doc, name)) return false;
  const old = `{${t.name}}`;
  t.name = name;
  eachName(doc, s => s.replaceAll(old, `{${name}}`));
  return true;
}
/* Al borrar una pieza, su nombre se queda como texto normal. */
function removeToken(doc, id) {
  const t = doc.naming.tokens.find(x => x.id === id);
  eachName(doc, s => s.replaceAll(`{${t.name}}`, t.name));
  doc.naming.tokens = doc.naming.tokens.filter(x => x !== t);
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
  for (const t of doc.naming.tokens) for (const k of Object.keys(t.byStage)) if (!t.byStage[k] || !doc.stages.some(s => s.id === k)) delete t.byStage[k];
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
  for (const t of doc.naming.tokens) {
    const o = base.naming.tokens.find(x => x.id === t.id);
    if (!o) out.push({ kind: 'pieza-nueva', after: t.name });
    else if (o.name !== t.name || o.desc !== t.desc || o.example !== t.example || JSON.stringify(o.byStage) !== JSON.stringify(t.byStage)) out.push({ kind: 'pieza-cambiada', before: `${o.name}: ${o.example}`, after: `${t.name}: ${t.example}` });
  }
  for (const t of base.naming.tokens) if (!doc.naming.tokens.some(x => x.id === t.id)) out.push({ kind: 'pieza-eliminada', before: t.name });
  if (doc.naming.rules !== base.naming.rules) out.push({ kind: 'reglas-de-nombres' });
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
  L.push('  </etapas>', '  <!-- Las piezas van entre llaves en los nombres: {CÓDIGO} - {TÍTULO}. -->', '  <nombres>');
  for (const t of doc.naming.tokens) {
    L.push(`    <pieza${at({ id: t.id, nombre: t.name, ejemplo: t.example })}>`);
    if (t.desc) L.push(`      <descripcion>${esc(t.desc)}</descripcion>`);
    for (const [k, v] of Object.entries(t.byStage)) L.push(`      <en-etapa${at({ id: k, ejemplo: v })}/>`);
    L.push('    </pieza>');
  }
  if (doc.naming.rules) L.push(`    <reglas>${esc(doc.naming.rules)}</reglas>`);
  L.push('  </nombres>');
  const base = baseline();
  for (const level of Object.keys(LEVELS)) {
    const known = indexTree(base.trees[level]);
    L.push(`  <nivel${at({ id: level, nombre: LEVELS[level] })}>`);
    const emit = (n, pad, parents) => {
      const path = [...parents, n.name], tag = { folder: 'carpeta', tab: 'pestana' }[n.type] || 'archivo', o = { id: n.id, nombre: n.name };
      if (hasTokens(doc, n.name)) o.ejemplo = exampleName(doc, n.name);
      if (tag === 'archivo') { o.tipo = n.type; o.formato = TYPES[n.type]; }
      if (level === 'project') {
        o.desde = n.stage;
        o.etapas = doc.stages.slice(stageIndex(doc, n.stage)).map(s => s.name).join(', ');
      } else if (n.holds && n.holds.length) o['proyectos-en-etapa'] = n.holds.join(' ');
      o.ruta = path.join(' / ');
      o.origen = known.has(n.id) ? 'original' : 'nueva';
      if (n.today) { o.propuesta = n.ok ? 'confirmada' : 'pendiente'; o.hoy = n.today; }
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
    if (e.getAttribute('hoy')) { n.today = e.getAttribute('hoy'); if (e.getAttribute('propuesta') === 'confirmada') n.ok = true; }
    if (level === 'project') n.stage = e.getAttribute('desde');
    else if (e.getAttribute('proyectos-en-etapa')) n.holds = e.getAttribute('proyectos-en-etapa').split(' ');
    if (n.type === 'folder') n.children = kids(e, 'carpeta', 'archivo').map(c => read(c, level));
    else if (n.type === 'sheet') n.children = kids(e, 'pestana').map(c => read(c, level));
    return n;
  };
  const names = kids(root, 'nombres')[0], known = new Set();
  const naming = names && { rules: text1(names, 'reglas'), tokens: kids(names, 'pieza').map(e => ({
    id: e.getAttribute('id') || newId(), name: (e.getAttribute('nombre') || '').replace(/[{}]/g, '').trim(), desc: text1(e, 'descripcion'), example: e.getAttribute('ejemplo') || '',
    byStage: Object.fromEntries(kids(e, 'en-etapa').map(k => [k.getAttribute('id'), k.getAttribute('ejemplo') || ''])),
  })).filter(t => t.name && !known.has(t.name) && known.add(t.name)) };
  const trees = {};
  for (const level of Object.keys(LEVELS)) {
    const box = kids(root, 'nivel').find(e => e.getAttribute('id') === level), top = box && kids(box, 'carpeta')[0];
    if (!top) throw new Error(`Al archivo le falta la parte «${LEVELS[level]}».`);
    trees[level] = read(top, level);
  }
  return normalize(migrate({ v: Number(root.getAttribute('version')) || 1, author: root.getAttribute('autor') || '', note: text1(root, 'comentario'), stages, trees, naming }));
}

if (typeof module !== 'undefined') module.exports = {
  TYPES, FILES, canHold, migrate, plain, nameParts, hasTokens, exampleName, renameToken, removeToken, COLORS, LEVELS, baseline, walk, indexTree, pathOf, moveNode, copyNode, uniqueName, normalize, setStage, removeStage, stageIndex, diffDoc, toXML, clone,
};
