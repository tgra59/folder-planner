/* Interfaz del planificador. Todo ocurre en el navegador; nada se envía a ningún sitio. */
const $ = id => document.getElementById(id);
const KEY = 'folder-planner-v1', UI_KEY = 'folder-planner-ui-v1';
const BLUE = '#4A9BF5';

/* ---------- Pequeñas ayudas de DOM ---------- */
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.filter(k => k != null && k !== false));
  return e;
}
function svg(html, cls, box = 24) {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="${cls}" viewBox="0 0 ${box} ${box}" aria-hidden="true">${html}</svg>`;   // solo dibujos fijos de este código
  return t.content.firstChild;
}
const ui = name => svg(LUCIDE[name], 'ui');
/* Hoja de papel con el color y el dibujo de cada tipo de archivo. */
const GLYPH = {
  sheet: ['#1E9E57', '<path d="M8 11h8v7H8zM8 14.500h8M12 11v7"/>'],
  doc: ['#3B7DED', '<path d="M8 11.500h8M8 14.500h8M8 17.500h5"/>'],
  slides: ['#EFA500', '<path d="M8 11.500h8v5.500H8z"/>'],
  form: ['#7B4FC9', '<path d="M8.500 11.500h.01M11.500 11.500H16M8.500 14.500h.01M11.500 14.500H16M8.500 17.500h.01M11.500 17.500H16"/>'],
  pdf: ['#DE3E35', '<path d="M8 18c3-1 5-4 4.500-6.500-.300-1-1.300-.800-1.200.300.300 2.500 2.500 4.200 4.700 4.200"/>'],
  image: ['#D6568F', '<path d="M7.500 18l3-4 2 2.500 1.500-1.700 2.500 3.200zM14.500 11.500h.01"/>'],
  video: ['#D9512C', '<path d="M10 11.300v6l5-3z" fill="#fff"/>'],
  other: ['#7C8794', '<path d="M9 14.500h.01M12 14.500h.01M15 14.500h.01"/>'],
};
function fileIcon(type, color = BLUE) {
  if (type === 'tab') return svg('<path d="M3 5.500A1.500 1.500 0 0 1 4.500 4h15A1.500 1.500 0 0 1 21 5.500V16H3z" fill="#1E9E57" fill-opacity=".3"/><path d="M5 16h9v3.500a1.500 1.500 0 0 1-1.500 1.500h-6A1.500 1.500 0 0 1 5 19.500z" fill="#1E9E57"/><path d="M3 10h18M10 4v12" stroke="#1E9E57" stroke-width="1.500"/>', 'ft');
  if (type === 'folder') {
    const s = svg('<path class="back" d="M2 6.500A2.500 2.500 0 0 1 4.500 4h4.100c.700 0 1.300.300 1.800.800L11.700 6H19.500A2.500 2.500 0 0 1 22 8.500V17.500A2.500 2.500 0 0 1 19.500 20h-15A2.500 2.500 0 0 1 2 17.500z"/><path class="front" d="M2 10.500A1.500 1.500 0 0 1 3.500 9h17a1.500 1.500 0 0 1 1.500 1.500v7a2.500 2.500 0 0 1-2.500 2.500h-15A2.500 2.500 0 0 1 2 17.500z"/>', 'ft folder');
    s.style.setProperty('--c', color);
    return s;
  }
  const [c, g] = GLYPH[type];
  return svg(`<path d="M4 4.500A2.500 2.500 0 0 1 6.500 2H14l6 6v11.500a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 19.500z" fill="${c}"/><path d="M14 2l6 6h-4.500A1.500 1.500 0 0 1 14 6.500z" fill="#fff" fill-opacity=".45"/><g fill="none" stroke="#fff" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round">${g}</g>`, 'ft');
}
const dot = color => { const d = el('span', { class: 'dot' }); d.style.background = color; return d; };
document.querySelectorAll('[data-icon]').forEach(b => b.prepend(ui(b.dataset.icon)));

/* ---------- Estado ---------- */
let doc = load();
const st = Object.assign({ level: 'project', view: innerWidth < 760 ? 'list' : 'map', stage: null, closed: [] }, readJSON(UI_KEY));
if (!LEVELS[st.level]) st.level = 'project';
if (!doc.stages.some(s => s.id === st.stage)) st.stage = null;
/* Lo que está cerrado se recuerda por separado en cada vista. Lo menos usado empieza cerrado para que el mapa se lea. */
const shut = new Set(st.closedV === 3 ? st.closed : ['drive:d-templates', 'drive:d-projects', 'master:d-tb', 'master:d-tp', 'master:d-tl']);
st.closedV = 3;
const closed = {
  has: id => shut.has(`${viewKey()}:${id}`), add: id => shut.add(`${viewKey()}:${id}`), delete: id => shut.delete(`${viewKey()}:${id}`),
  clear: () => { for (const k of [...shut]) if (k.startsWith(viewKey() + ':')) shut.delete(k); },
};
let selected = null, editing = null, undo = [], redo = [], saveFailed = false;
let cam = { x: 40, y: 40, z: 1 }, needFit = true;

function readJSON(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }
function load() {
  try { const d = readJSON(KEY); if (d && d.stages && d.trees) return normalize(migrate(d)); } catch { /* copia dañada: se empieza de cero */ }
  return normalize(baseline());
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(doc)); saveFailed = false; }
  catch { if (!saveFailed) toast('Este navegador no deja guardar. Exporta antes de cerrar la página.'); saveFailed = true; }
}
function saveUI() { st.closed = [...shut]; try { localStorage.setItem(UI_KEY, JSON.stringify(st)); } catch { /* solo preferencias */ } }
/* La carpeta MASTER es la misma del Drive, vista de cerca. Si se borra, su vista desaparece. */
const master = () => indexTree(doc.trees.drive).get('d-master')?.node;
const inMaster = () => st.level === 'drive' && !!st.master && !!master();
const tree = () => (inMaster() ? master() : doc.trees[st.level]);
const viewKey = () => (inMaster() ? 'master' : st.level);
const viewName = () => (inMaster() ? 'Hojas y plantillas' : LEVELS[st.level]);
const stageOf = id => doc.stages.find(s => s.id === id);
const viewIdx = () => (st.level === 'project' && st.stage ? stageIndex(doc, st.stage) : Infinity);
const shown = n => st.level !== 'project' || stageIndex(doc, n.stage) <= viewIdx();
const nodeColor = n => (st.level === 'project' ? stageOf(n.stage).color : BLUE);
const cur = () => selected && indexTree(tree()).get(selected);

function snapshot() { undo.push(JSON.stringify(doc)); if (undo.length > 150) undo.shift(); redo = []; }
/* Cada cambio pasa por aquí: guarda para poder deshacer, aplica, guarda en el navegador y repinta. */
function change(fn, message) {
  const before = JSON.stringify(doc), r = fn();
  if (r === false) return false;
  normalize(doc);
  if (JSON.stringify(doc) !== before) { undo.push(before); if (undo.length > 150) undo.shift(); redo = []; save(); }
  render();
  const m = typeof message === 'function' ? message(r) : message;
  if (m) toast(m, true);
  return r;
}
function travel(from, to) {
  if (!from.length) return;
  finishRename();
  to.push(JSON.stringify(doc));
  doc = JSON.parse(from.pop());
  if (st.stage && !stageOf(st.stage)) st.stage = null;
  if (selected && !cur()) selected = null;
  hideToast(); save(); render();
}
/* Texto que se escribe seguido: un solo paso de deshacer por campo. */
function liveText(input, apply) {
  let started = false;
  input.addEventListener('focus', () => { started = false; });
  input.addEventListener('input', () => {
    if (!started) { snapshot(); started = true; }
    apply(input.value); save(); if (st.page === 'names') renderSchemes(); else renderCanvas(); renderSidebar(); renderBar();
  });
}

/* ---------- Avisos y menús ---------- */
let toastTimer;
function toast(text, canUndo) {
  $('toast').replaceChildren(el('span', {}, text), canUndo ? el('button', { onclick: () => travel(undo, redo) }, 'Deshacer') : '');
  $('toast').hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 6000);
}
function hideToast() { $('toast').hidden = true; }
let menuFrom = null;
function openMenu(at, items) {
  const m = $('menu');
  menuFrom = document.activeElement;
  m.replaceChildren(...items.filter(Boolean).map(i => i === '-' ? el('hr') : i.title ? el('p', {}, i.title)
    : el('button', { role: 'menuitem', class: i.danger ? 'danger' : '', disabled: i.disabled, onclick: () => { closeMenu(); i.run(); } }, i.icon, el('span', {}, i.label), i.key && el('kbd', {}, i.key))));
  m.hidden = false;
  const r = at instanceof Element ? at.getBoundingClientRect() : { left: at.x, bottom: at.y, top: at.y };
  const w = m.offsetWidth, h = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
  m.style.top = (r.bottom + 4 + h < innerHeight ? r.bottom + 4 : Math.max(8, Math.min(r.top - h - 4, innerHeight - h - 8))) + 'px';
  m.querySelector('button:not(:disabled)')?.focus();
}
function closeMenu(back) { if ($('menu').hidden) return; $('menu').hidden = true; if (back && menuFrom?.isConnected) menuFrom.focus({ preventScroll: true }); }
document.addEventListener('pointerdown', e => { if (!$('menu').contains(e.target)) closeMenu(); }, true);
$('menu').addEventListener('keydown', e => {
  const b = [...$('menu').querySelectorAll('button:not(:disabled)')], i = b.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') b[(i + 1) % b.length].focus();
  else if (e.key === 'ArrowUp') b[(i - 1 + b.length) % b.length].focus();
  else if (e.key === 'Escape' || e.key === 'Tab') closeMenu(true);
  else return;
  e.preventDefault(); e.stopPropagation();
});

/* ---------- Acciones sobre carpetas y archivos ---------- */
function select(id, focus) {
  if (selected !== id) { selected = id; render(); }
  if (focus) focusNode(id);
}
function focusNode(id) {
  const n = $('canvas').querySelector(`[data-id="${CSS.escape(id)}"]`);
  if (!n) return;
  n.focus({ preventScroll: st.view === 'map' });
  if (st.view === 'map') reveal(n);
}
function addNode(parentId, type) {
  const e = indexTree(tree()).get(parentId);
  const node = { id: newId(), type, name: uniqueName(e.node, { folder: 'Nueva carpeta', tab: 'Nueva pestaña' }[type] || `Nuevo ${TYPES[type]}`), desc: '', children: [] };
  if (st.level === 'project') {
    const i = Math.max(stageIndex(doc, e.node.stage), st.stage ? viewIdx() : 0);
    node.stage = doc.stages[i].id;
  }
  closed.delete(parentId); saveUI();
  selected = node.id; editing = node.id;
  change(() => { e.node.children.push(node); });
}
function removeNode(id) {
  const e = indexTree(tree()).get(id);
  if (!e || !e.parent) return;
  const i = e.parent.children.indexOf(e.node), next = e.parent.children[i + 1] || e.parent.children[i - 1] || e.parent;
  let inside = -1; walk(e.node, () => inside++);
  selected = shown(next) ? next.id : e.parent.id;
  change(() => { e.parent.children.splice(i, 1); }, `«${plain(e.node.name)}» eliminada${inside ? `, con ${inside} ${inside === 1 ? 'elemento' : 'elementos'} dentro` : ''}.`.replace('eliminada', ['folder', 'tab'].includes(e.node.type) ? 'eliminada' : 'eliminado'));
  focusNode(selected);
}
function duplicate(id) {
  const e = indexTree(tree()).get(id);
  if (!e || !e.parent) return;
  const c = copyNode(e.node);
  walk(c, x => { delete x.today; delete x.ok; });
  c.name = uniqueName(e.parent, `${c.name} copia`);
  selected = editing = c.id;
  change(() => { e.parent.children.splice(e.parent.children.indexOf(e.node) + 1, 0, c); });
}
function moveTo(id, parentId, index) {
  const e = indexTree(tree()).get(id), was = e.node.stage;
  closed.delete(parentId);
  change(() => moveNode(tree(), id, parentId, index), () => {
    const now = indexTree(tree()).get(id);
    return st.level === 'project' && now.node.stage !== was ? `Ahora aparece desde ${stageOf(now.node.stage).name}, como la carpeta que la contiene.` : '';
  });
}
function shift(id, by) {
  const e = indexTree(tree()).get(id);
  if (!e || !e.parent) return;
  const sib = e.parent.children, i = sib.indexOf(e.node);
  let j = i + by;
  while (sib[j] && !shown(sib[j])) j += by;
  if (!sib[j]) return;
  change(() => { sib.splice(i, 1); sib.splice(j, 0, e.node); });
  focusNode(id);
}
function chooseStage(id, stageId) {
  change(() => setStage(doc, id, stageId), r => {
    const n = stageOf(stageId).name, p = [];
    if (r.above) p.push(`${r.above === 1 ? 'la carpeta que la contiene' : `las ${r.above} carpetas que la contienen`}`);
    if (r.inside) p.push(`${r.inside} ${r.inside === 1 ? 'elemento' : 'elementos'} de dentro`);
    return p.length ? `También pasa a ${n}: ${p.join(' y ')}.` : '';
  });
}
const addItems = id => indexTree(tree()).get(id).node.type === 'sheet' ? [{ label: 'Pestaña', icon: fileIcon('tab'), run: () => addNode(id, 'tab') }] : [
  { label: 'Carpeta', icon: fileIcon('folder'), key: 'N', run: () => addNode(id, 'folder') }, '-',
  ...FILES.map(t => ({ label: TYPES[t], icon: fileIcon(t), run: () => addNode(id, t) })),
];
function nodeMenu(at, id) {
  const { node, parent } = indexTree(tree()).get(id), root = !parent;
  openMenu(at, [
    node.type === 'folder' && { label: 'Nueva subcarpeta', icon: ui('folder-plus'), key: 'N', run: () => addNode(id, 'folder') },
    node.type === 'folder' && { label: 'Nuevo archivo…', icon: ui('file-plus'), run: () => openMenu(at, addItems(id).slice(2)) },
    node.type === 'sheet' && { label: 'Nueva pestaña', icon: ui('plus'), run: () => addNode(id, 'tab') },
    canHold(node, 'folder') || node.type === 'sheet' ? '-' : null,
    { label: 'Cambiar nombre', icon: ui('pencil'), key: '↩', run: () => rename(id) },
    !root && { label: 'Duplicar', icon: ui('copy'), key: '⌘D', run: () => duplicate(id) },
    !root && { label: 'Subir', icon: ui('arrow-up'), key: '⌥↑', run: () => shift(id, -1) },
    !root && { label: 'Bajar', icon: ui('arrow-down'), key: '⌥↓', run: () => shift(id, 1) },
    !root && '-',
    !root && { label: 'Eliminar', icon: ui('trash-2'), key: '⌫', danger: true, run: () => removeNode(id) },
  ]);
}
function rename(id) { selected = id; editing = id; render(); }
function finishRename() { const i = $('canvas').querySelector('.rename'); if (i) i.blur(); }
function toggle(id) { closed.has(id) ? closed.delete(id) : closed.add(id); saveUI(); render(); }

/* ---------- Nombres con piezas ---------- */
/* Pinta un nombre: cada pieza destacada, o su ejemplo si se piden ejemplos. */
function nameNodes(name, example = st.example) {
  return nameParts(doc, name).map(p => p.token ? el('span', { class: 'tok' }, example ? tokenValue(p.token, st.level === 'project' ? st.stage : null) : p.token.name) : p.text);
}
/* Cambio sin repintar los campos en los que se está escribiendo. */
function quiet(fn) {
  const before = JSON.stringify(doc);
  if (fn() === false || JSON.stringify(doc) === before) return false;
  undo.push(before); redo = []; save(); renderSchemes(); renderSidebar(); renderBar();
  return true;
}
function renderNames() {
  const text = (label, value, apply, attrs = {}) => { const i = el('input', { 'aria-label': label, value, ...attrs }); liveText(i, apply); return i; };
  const rows = doc.naming.tokens.map(t => {
    const name = el('input', { class: 'tokname', 'aria-label': 'Nombre de la pieza', value: t.name, maxlength: 30 });
    name.addEventListener('change', () => { if (!quiet(() => renameToken(doc, t.id, name.value)) && name.value.trim().toUpperCase() !== t.name) toast('Ese nombre está vacío o ya lo usa otra pieza.'); name.value = t.name; });
    const own = Object.keys(t.byStage).length;
    return el('div', { class: 'token' }, name, text('Ejemplo', t.example, v => { t.example = v; }, { maxlength: 80 }), text('Cómo se escribe', t.desc, v => { t.desc = v; }),
      el('button', { class: 'btn icon', 'aria-label': `Eliminar la pieza ${t.name}`, title: 'Eliminar', onclick: () => change(() => removeToken(doc, t.id), `Pieza «${t.name}» eliminada. En los nombres queda como texto normal.`) }, ui('trash-2')),
      el('details', { open: own > 0 }, el('summary', {}, 'Cambia según la etapa'),
        el('div', { class: 'bystage' }, ...doc.stages.map(s => el('label', {}, dot(s.color), el('span', {}, s.name), text(`Ejemplo en ${s.name}`, t.byStage[s.id] || '', v => { if (v) t.byStage[s.id] = v; else delete t.byStage[s.id]; }, { placeholder: 'Igual', maxlength: 80 }))))));
  });
  const rules = el('textarea', { rows: 5, 'aria-label': 'Reglas generales' });
  rules.value = doc.naming.rules; liveText(rules, v => { doc.naming.rules = v; });
  $('canvas').replaceChildren(el('div', { class: 'names' },
    el('h2', {}, 'Piezas'), el('p', {}, 'Las partes que cambian de un proyecto a otro. Se combinan para formar el nombre de cualquier carpeta o archivo.'),
    el('div', { class: 'token toks-head', 'aria-hidden': 'true' }, el('span', {}, 'Pieza'), el('span', {}, 'Ejemplo'), el('span', {}, 'Cómo se escribe')), ...rows,
    el('button', { class: 'btn', onclick: () => {
      let i = 1; while (doc.naming.tokens.some(t => t.name === `PIEZA ${i}`)) i++;
      change(() => { doc.naming.tokens.push({ id: newId(), name: `PIEZA ${i}`, desc: '', example: '', byStage: {} }); });
      const f = [...$('canvas').querySelectorAll('.tokname')].at(-1); f.focus(); f.select();
    } }, ui('plus'), 'Nueva pieza'),
    el('h2', {}, 'Reglas generales'), rules,
    el('h2', {}, 'Nombres que usan piezas'), el('p', {}, 'Haz clic en uno para cambiarlo. Para crear otro, inserta una pieza en el nombre de cualquier carpeta o archivo.'),
    el('div', { id: 'schemes' })));
  renderSchemes();
}
function renderSchemes() {
  const box = $('schemes'); if (!box) return;
  const list = [];
  for (const level of Object.keys(LEVELS)) {
    const idx = indexTree(doc.trees[level]);
    for (const [id, { node, parent }] of idx) if (hasTokens(doc, node.name)) list.push(el('button', { class: 'scheme', onclick: () => {
      goLevel(level); if (st.view !== 'list' && st.view !== 'map') st.view = 'list'; st.stage = null;
      for (let p = parent; p; p = idx.get(p.id).parent) closed.delete(p.id);
      saveUI(); selected = null; select(id, true);
    } }, fileIcon(node.type), el('span', { class: 'sch' }, el('span', { class: 'name' }, ...nameNodes(node.name, false)),
      el('small', {}, level === 'project' ? doc.stages.map(s => exampleName(doc, node.name, s.id)).filter((x, i, a) => i >= stageIndex(doc, node.stage) && a.indexOf(x, stageIndex(doc, node.stage)) === i).join('  →  ') : exampleName(doc, node.name))),
      el('small', { class: 'where' }, parent ? 'En ' + plain(parent.name) : LEVELS[level])));
  }
  box.replaceChildren(...(list.length ? list : [el('p', {}, 'Todavía ningún nombre lleva piezas.')]));
}

/* ---------- Dibujo del árbol ---------- */
function nameEl(n) {
  if (editing !== n.id) return el('span', { class: 'name', title: `${plain(n.name)}${hasTokens(doc, n.name) ? `\nEjemplo: ${exampleName(doc, n.name, st.level === 'project' ? st.stage : null)}` : ''}` }, ...nameNodes(n.name));
  const input = el('input', { class: 'rename', value: n.name, 'aria-label': 'Nombre', maxlength: 120 });
  let done = false;
  const finish = ok => {
    if (done) return;
    done = true; editing = null;
    const v = input.value.trim();
    change(() => { if (ok && v) n.name = v; });
  };
  input.addEventListener('blur', () => finish(true));
  input.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); finish(e.key === 'Enter'); focusNode(n.id); }
  });
  ['pointerdown', 'dblclick', 'click'].forEach(t => input.addEventListener(t, e => e.stopPropagation()));
  return input;
}
function wire(e, n, isRoot) {
  e.dataset.id = n.id;
  e.setAttribute('role', 'treeitem');
  e.setAttribute('aria-selected', selected === n.id);
  e.tabIndex = (selected ? selected === n.id : isRoot) ? 0 : -1;
  if (n.children.some(shown)) e.setAttribute('aria-expanded', !closed.has(n.id));
  e.addEventListener('click', () => { if (editing !== n.id) select(n.id, true); });
  e.addEventListener('focus', () => { if (!press && selected !== n.id && e.matches(':focus-visible')) select(n.id, true); });
  e.addEventListener('dblclick', ev => { if (!ev.target.closest('button')) rename(n.id); });
  e.addEventListener('contextmenu', ev => { ev.preventDefault(); select(n.id); nodeMenu({ x: ev.clientX, y: ev.clientY }, n.id); });
  if (!isRoot && editing !== n.id) e.addEventListener('pointerdown', ev => {
    if (ev.pointerType === 'mouse' && ev.button === 0 && !ev.target.closest('button,input')) press = { id: n.id, e, x: ev.clientX, y: ev.clientY };
  });
}
/* Arrastrar con el ratón. En pantallas táctiles se mueve con «Está dentro de». */
let press = null, ghost = null, justDragged = false;
function dropAt(x, y) {
  const e = document.elementFromPoint(x, y)?.closest('.node,.row'), f = e && indexTree(tree()).get(e.dataset.id);
  const zone = f && dropZone(e, f.node, !f.parent, y);
  return zone ? { e, zone, ...f } : null;
}
function endDrag() { clearDrop(); ghost?.remove(); press?.e.classList.remove('dragging'); document.body.classList.remove('is-dragging'); ghost = press = dragging = null; }
addEventListener('pointerdown', () => { justDragged = false; }, true);
addEventListener('pointermove', ev => {
  if (!press) return;
  if (!(ev.buttons & 1)) return endDrag();
  if (!dragging) {
    if (Math.hypot(ev.clientX - press.x, ev.clientY - press.y) < 5) return;
    dragging = press.id;
    const n = indexTree(tree()).get(dragging).node;
    ghost = el('div', { class: 'ghost' }, fileIcon(n.type, nodeColor(n)), plain(n.name));
    document.body.append(ghost); document.body.classList.add('is-dragging'); press.e.classList.add('dragging');
  }
  ghost.style.transform = `translate(${ev.clientX + 12}px,${ev.clientY + 8}px)`;
  // Cerca del borde, el árbol se desplaza para llegar a lo que no se ve.
  const c = $('canvas'), r = c.getBoundingClientRect(), push = (v, lo, hi) => (v < lo + 36 ? 12 : v > hi - 36 ? -12 : 0);
  const dx = push(ev.clientX, r.left, r.right), dy = push(ev.clientY, r.top, r.bottom);
  if (st.view === 'map') { if (dx || dy) { cam.x += dx; cam.y += dy; applyCam(); } } else c.scrollTop -= dy;
  clearDrop();
  const t = dropAt(ev.clientX, ev.clientY);
  if (t) t.e.classList.add('drop-' + t.zone);
});
addEventListener('pointerup', ev => {
  if (!dragging) { press = null; return; }
  const id = dragging, t = dropAt(ev.clientX, ev.clientY);
  endDrag(); justDragged = true;
  if (!t) return;
  selected = id;
  if (t.zone === 'in') moveTo(id, t.node.id);
  else moveTo(id, t.parent.id, t.parent.children.indexOf(t.node) + (t.zone === 'after' ? 1 : 0));
});
addEventListener('click', e => { if (justDragged) { justDragged = false; e.stopPropagation(); } }, true);
addEventListener('keydown', e => { if (dragging && e.key === 'Escape') { endDrag(); justDragged = true; e.stopPropagation(); } }, true);
let dragging = null;
function dropZone(e, n, isRoot, y) {
  if (!dragging) return null;
  const d = indexTree(tree()).get(dragging);
  if (!d || contains(d.node, n.id)) return null;
  if (isRoot) return 'in';
  const r = e.getBoundingClientRect(), t = (y - r.top) / r.height;
  const beside = canHold(indexTree(tree()).get(n.id).parent, d.node.type), inside = canHold(n, d.node.type);
  if (!beside) return inside ? 'in' : null;
  if (!inside) return t < .5 ? 'before' : 'after';
  return t < .27 ? 'before' : t > .73 ? 'after' : 'in';
}
const clearDrop = () => document.querySelectorAll('.drop-in,.drop-before,.drop-after').forEach(x => x.classList.remove('drop-in', 'drop-before', 'drop-after'));
const kidsOf = n => (closed.has(n.id) ? [] : n.children.filter(shown));
const pending = n => !!n.today && !n.ok;
const isNew = n => st.level === 'project' && st.stage && n.stage === st.stage && n !== tree();
const button = (cls, label, icon, run) => el('button', { class: cls, 'aria-label': label, title: label, tabindex: -1, onclick: e => { e.stopPropagation(); run(e.currentTarget); } }, icon);
function holdsTags(n) {
  return (n.holds || []).map(h => el('span', { class: 'tag' }, dot(stageOf(h).color), `Proyectos en ${stageOf(h).name}`));
}

const GAP = 46, VGAP = 7;
/* Cada columna del mapa es tan ancha como su nombre más largo, dentro de un límite. */
const pen = document.createElement('canvas').getContext('2d');
function nameWidth(n) {
  pen.font = `600 15.5px ${getComputedStyle(document.body).fontFamily}`;
  const extra = nameParts(doc, n.name).filter(p => p.token).length * 8;
  const text = st.example ? exampleName(doc, n.name, st.level === 'project' ? st.stage : null) : plain(n.name);
  return Math.min(430, Math.max(n.desc || pending(n) ? 210 : 150, Math.ceil(pen.measureText(text).width) + extra + 62));
}
let lastPos = new Map(), lastLevel = null;
function renderMap() {
  const world = el('div', { class: 'world', role: 'tree', 'aria-label': viewName() }), pos = new Map(), lines = [];
  const height = n => (n.desc || pending(n) || (st.level === 'drive' && n.holds?.length) ? 54 : 38);
  let y = 0, right = 0;
  const wide = [], left = [0];
  walkShown(tree(), (n, p, d) => { wide[d] = Math.max(wide[d] || 0, nameWidth(n)); });
  wide.forEach((w, d) => { left[d + 1] = left[d] + w + GAP; });
  const place = (n, depth) => {
    const kids = kidsOf(n), h = height(n), p = { x: left[depth], w: wide[depth], h };
    pos.set(n.id, p); right = Math.max(right, p.x + p.w);
    if (!kids.length) { p.y = y; y += h + VGAP; return p; }
    const top = y, ps = kids.map(k => place(k, depth + 1));
    p.y = (ps[0].y + ps[0].h / 2 + ps.at(-1).y + ps.at(-1).h / 2) / 2 - h / 2;
    if (p.y < top) p.y = top;
    y = Math.max(y, p.y + h + VGAP);
    ps.forEach((q, i) => lines.push([p, q, kids[i]]));
    if (depth < 2) y += 5;
    return p;
  };
  place(tree(), 0);
  const NS = 'http://www.w3.org/2000/svg', g = document.createElementNS(NS, 'svg');
  g.setAttribute('class', 'lines'); g.setAttribute('width', right); g.setAttribute('height', y); g.setAttribute('aria-hidden', 'true');
  for (const [p, q, n] of lines) {
    const x1 = p.x + p.w, y1 = p.y + p.h / 2, x2 = q.x, y2 = q.y + q.h / 2, m = (x1 + x2) / 2, l = document.createElementNS(NS, 'path');
    l.setAttribute('d', `M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}`);
    if (isNew(n)) l.style.stroke = nodeColor(n);
    g.append(l);
  }
  world.append(g);
  walkShown(tree(), (n, parent, depth) => {
    const p = pos.get(n.id), hidden = closed.has(n.id) ? n.children.filter(shown).length : 0, has = n.children.some(shown);
    const second = st.level === 'drive' && n.holds?.length ? el('span', { class: 'tags' }, ...holdsTags(n)) : (n.desc || pending(n)) && el('span', { class: 'desc', title: n.desc }, pending(n) && el('b', { class: 'prop' }, 'Propuesta'), n.desc);
    const e = el('div', { class: `node ${n.type === 'folder' ? 'is-folder' : 'is-file'}${isNew(n) ? ' is-new' : ''}${parent ? '' : ' is-root'}` },
      fileIcon(n.type, nodeColor(n)), el('span', { class: 'text' }, nameEl(n), second),
      ['folder', 'sheet'].includes(n.type) && button('add', `Añadir dentro de ${plain(n.name)}`, ui('plus'), b => { select(n.id); openMenu(b.isConnected ? b : $('canvas').querySelector(`[data-id="${CSS.escape(n.id)}"]`), addItems(n.id)); }),
      has && button('fold' + (hidden ? ' closed' : ''), hidden ? `Abrir (${hidden} dentro)` : 'Cerrar', hidden ? String(hidden) : ui('minus'), () => toggle(n.id)));
    e.setAttribute('aria-level', depth + 1);
    e.setAttribute('aria-label', label(n));
    Object.assign(e.style, { left: p.x + 'px', top: p.y + 'px', width: p.w + 'px', height: p.h + 'px' });
    e.style.setProperty('--c', nodeColor(n));
    wire(e, n, !parent);
    world.append(e);
  });
  world.dataset.w = right; world.dataset.h = y;
  $('canvas').replaceChildren(world);
  if (needFit || lastLevel !== viewKey()) { fit(.64); needFit = false; } else applyCam();
  // Al cambiar de etapa o mover algo, cada carpeta viaja a su sitio para que se vea qué ha cambiado.
  if (lastLevel === viewKey() && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const ease = { duration: 260, easing: 'cubic-bezier(.16,1,.3,1)' };
    let moved = false;
    world.querySelectorAll('.node').forEach(e => {
      const a = lastPos.get(e.dataset.id), b = pos.get(e.dataset.id);
      if (!a) { moved = true; e.animate([{ opacity: .2, transform: 'translateX(-14px)' }, { opacity: 1, transform: 'none' }], ease); }
      else if (a.x !== b.x || a.y !== b.y) { moved = true; e.animate([{ transform: `translate(${a.x - b.x}px,${a.y - b.y}px)` }, { transform: 'none' }], ease); }
    });
    if (moved) g.animate([{ opacity: 0 }, { opacity: 1 }], ease);
  }
  lastPos = pos; lastLevel = viewKey();
}
function walkShown(n, fn, parent = null, depth = 0) { fn(n, parent, depth); kidsOf(n).forEach(c => walkShown(c, fn, n, depth + 1)); }
const label = n => `${plain(n.name)}, ${TYPES[n.type]}${st.level === 'project' ? `, desde ${stageOf(n.stage).name}` : ''}`;

function renderList() {
  const top = $('canvas').scrollTop, body = el('div', { role: 'tree', 'aria-label': viewName(), class: 'rows' });
  walkShown(tree(), (n, parent, depth) => {
    const has = n.children.some(shown);
    const e = el('div', { class: `row${isNew(n) ? ' is-new' : ''}` },
      el('span', { class: 'c-name' },
        has ? button('twist' + (closed.has(n.id) ? '' : ' open'), closed.has(n.id) ? 'Abrir' : 'Cerrar', ui('chevron-right'), () => toggle(n.id)) : el('span', { class: 'twist' }),
        fileIcon(n.type, nodeColor(n)), nameEl(n),
        ['folder', 'sheet'].includes(n.type) && button('add', `Añadir dentro de ${plain(n.name)}`, ui('plus'), b => { const r = b.getBoundingClientRect(); select(n.id); openMenu({ x: r.left, y: r.bottom }, addItems(n.id)); })),
      el('span', { class: 'c-desc', title: n.desc }, pending(n) && el('b', { class: 'prop' }, 'Propuesta'), n.desc || ''),
      el('span', { class: 'c-stage' }, ...(st.level === 'project' ? [dot(nodeColor(n)), stageOf(n.stage).name] : holdsTags(n))));
    e.style.setProperty('--d', depth); e.style.setProperty('--c', nodeColor(n));
    e.setAttribute('aria-level', depth + 1); e.setAttribute('aria-label', label(n));
    wire(e, n, !parent);
    body.append(e);
  });
  $('canvas').replaceChildren(el('div', { class: 'list' },
    el('div', { class: 'head', 'aria-hidden': 'true' }, el('span', {}, 'Nombre'), el('span', {}, 'Qué va dentro'), el('span', {}, st.level === 'project' ? 'Aparece desde' : 'Proyectos')), body));
  $('canvas').scrollTop = top;
  lastLevel = null;
}
function renderCanvas() {
  if (st.page === 'names') { const y = $('canvas').scrollTop; $('canvas').className = 'canvas page'; renderNames(); $('canvas').scrollTop = y; lastLevel = null; return; }
  const had = $('canvas').contains(document.activeElement) && document.activeElement.dataset?.id;
  $('canvas').className = 'canvas ' + st.view;
  st.view === 'map' ? renderMap() : renderList();
  const i = $('canvas').querySelector('.rename');
  if (i) { if (st.view === 'map') reveal(i.closest('.node')); else i.scrollIntoView({ block: 'nearest' }); i.focus({ preventScroll: true }); i.select(); }
  else if (had) $('canvas').querySelector(`[data-id="${CSS.escape(selected || had)}"]`)?.focus({ preventScroll: true });
}

/* ---------- Mover y ampliar el mapa ---------- */
function applyCam() {
  const w = $('canvas').querySelector('.world');
  if (w) w.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.z})`;
  $('z-val').textContent = Math.round(cam.z * 100) + ' %';
}
function fit(min = .2) {
  const w = $('canvas').querySelector('.world'), c = $('canvas');
  if (!w) return;
  const W0 = +w.dataset.w, H0 = +w.dataset.h, z = Math.max(min, Math.min(1, (c.clientWidth - 72) / W0, (c.clientHeight - 100) / H0));
  cam = { z, x: Math.max(28, (c.clientWidth - W0 * z) / 2), y: Math.max(24, (c.clientHeight - 40 - H0 * z) / 2) };
  // Si no cabe todo, al menos la carpeta principal tiene que verse.
  const root = parseFloat(w.querySelector('.is-root').style.top) * z;
  cam.y = Math.min(cam.y, c.clientHeight * .6 - root);
  applyCam();
}
function zoomAt(f, x = $('canvas').clientWidth / 2, y = $('canvas').clientHeight / 2) {
  const z = Math.max(.2, Math.min(2, cam.z * f));
  cam = { z, x: x - (x - cam.x) * z / cam.z, y: y - (y - cam.y) * z / cam.z };
  applyCam();
}
function reveal(e) {
  const c = $('canvas').getBoundingClientRect(), x = c.left + cam.x + parseFloat(e.style.left) * cam.z, y = c.top + cam.y + parseFloat(e.style.top) * cam.z;
  const w = parseFloat(e.style.width) * cam.z, h = 54 * cam.z, pad = 24;
  if (x < c.left + pad) cam.x += c.left + pad - x; else if (x + w > c.right - pad) cam.x -= x + w - c.right + pad;
  if (y < c.top + pad) cam.y += c.top + pad - y; else if (y + h > c.bottom - 60) cam.y -= y + h - c.bottom + 60;
  applyCam();
}
$('canvas').addEventListener('wheel', e => {
  if (st.view !== 'map' || st.page) return;
  e.preventDefault();
  const r = $('canvas').getBoundingClientRect(), k = e.deltaMode === 1 ? 16 : 1;
  if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * k * .008), e.clientX - r.left, e.clientY - r.top);
  else { cam.x -= e.deltaX * k; cam.y -= e.deltaY * k; applyCam(); }
}, { passive: false });
const touches = new Map();
let panned = false;
$('canvas').addEventListener('pointerdown', e => {
  if (st.view !== 'map' || st.page || e.button || (e.pointerType === 'mouse' && e.target.closest('.node'))) return;
  if (!touches.size) panned = false;
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
});
addEventListener('pointermove', e => {
  const p = touches.get(e.pointerId);
  if (!p) return;
  const o = [...touches].find(([id]) => id !== e.pointerId)?.[1], r = $('canvas').getBoundingClientRect();
  if (!panned && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 4) return;
  panned = true; $('canvas').classList.add('panning');
  if (o) zoomAt(Math.hypot(e.clientX - o.x, e.clientY - o.y) / Math.max(1, Math.hypot(p.x - o.x, p.y - o.y)), o.x - r.left, o.y - r.top);
  else { cam.x += e.clientX - p.x; cam.y += e.clientY - p.y; applyCam(); }
  p.x = e.clientX; p.y = e.clientY;
});
['pointerup', 'pointercancel'].forEach(t => addEventListener(t, e => { touches.delete(e.pointerId); if (!touches.size) $('canvas').classList.remove('panning'); }));
$('canvas').addEventListener('click', e => { if (!e.target.closest('.node,.row,.head,.names') && !panned && selected) { selected = null; render(); } });

/* ---------- Barra lateral ---------- */
function goLevel(l, m = false) { finishRename(); st.level = l; st.master = m; st.page = null; selected = null; document.body.classList.remove('side-open'); saveUI(); render(); }
function goStage(id) { finishRename(); st.page = null; st.level = 'project'; st.stage = id; selected = null; document.body.classList.remove('side-open'); saveUI(); render(); }
function countNew(id) { let n = 0; walk(doc.trees.project, (x, p) => { if (p && x.type === 'folder' && x.stage === id) n++; }); return n; }
function renderSidebar() {
  const item = (on, icon, text, run, extra) => el('button', { class: 'item', 'aria-current': on ? 'true' : null, onclick: run }, icon, el('span', { class: 'lbl' }, text), extra);
  const names = st.page === 'names', inProject = st.level === 'project' && !names;
  $('sidebar').replaceChildren(...[
    el('h2', {}, 'Nivel'),
    item(!names && !inProject && !inMaster(), ui('hard-drive'), LEVELS.drive, () => goLevel('drive')),
    master() && item(!names && inMaster(), fileIcon('sheet'), 'Hojas y plantillas', () => goLevel('drive', true)),
    item(inProject, ui('folder-open'), LEVELS.project, () => goLevel('project')),
    item(names, ui('pencil'), 'Nombres', () => { finishRename(); st.page = 'names'; selected = null; document.body.classList.remove('side-open'); saveUI(); render(); }),
    el('h2', {}, 'Etapas del proyecto'),
    item(inProject && !st.stage, ui('layers'), 'Todas las etapas', () => goStage(null)),
    ...doc.stages.map(s => item(inProject && st.stage === s.id, dot(s.color), s.name, () => goStage(s.id),
      el('span', { class: 'count', title: 'Carpetas que se añaden en esta etapa' }, '+' + countNew(s.id)))),
    el('button', { class: 'item new', onclick: addStage }, ui('plus'), el('span', { class: 'lbl' }, 'Nueva etapa')),
    el('p', { class: 'foot' }, 'Se guarda solo en este navegador. Para compartirlo, usa Exportar.')].filter(Boolean));
}
function addStage() {
  finishRename();
  const id = newId(), used = new Set(doc.stages.map(s => s.color)), names = { children: doc.stages };
  // Con una etapa abierta, la nueva va justo después; si no, al final.
  const at = st.level === 'project' && st.stage ? viewIdx() + 1 : doc.stages.length;
  st.level = 'project'; st.page = null; selected = null;
  change(() => { doc.stages.splice(at, 0, { id, name: uniqueName(names, 'Nueva etapa'), color: COLORS.find(c => !used.has(c)) || COLORS[at % COLORS.length], desc: '' }); st.stage = id; });
  saveUI();
  const i = $('inspector').querySelector('input'); if (i) { i.focus(); i.select(); }
}
function shiftStage(id, by) {
  change(() => { const i = stageIndex(doc, id), [s] = doc.stages.splice(i, 1); doc.stages.splice(i + by, 0, s); });
}

/* ---------- Panel de detalles ---------- */
function field(text, input, hint) { return el('label', { class: 'field' }, el('span', {}, text), input, hint && el('small', {}, hint)); }
function renderInspector() {
  const box = $('inspector'), e = cur();
  if (st.page === 'names') {
    document.body.classList.remove('has-detail');
    return box.replaceChildren(el('div', { class: 'help' }, el('h2', {}, 'Cómo funcionan los nombres'),
      el('p', {}, 'Un nombre mezcla texto fijo y piezas. Las piezas se rellenan en cada proyecto.'),
      el('p', { class: 'sample' }, 'PENCIL ', ...nameNodes(doc.trees.project.name, false)), el('p', {}, `Ejemplo: PENCIL ${exampleName(doc, doc.trees.project.name)}`),
      el('ul', {}, el('li', {}, 'Si cambias el nombre de una pieza, cambia en todos los sitios donde se usa.'),
        el('li', {}, 'Una pieza puede tener otro ejemplo en cada etapa, como el código de una puja y el de un proyecto aprobado.'),
        el('li', {}, 'Con «Ver nombres de ejemplo» el árbol se ve como quedaría en un proyecto real.'))));
  }
  document.body.classList.toggle('has-detail', !!e || (st.level === 'project' && !!st.stage));
  if (e) return box.replaceChildren(...nodePanel(e));
  if (st.level === 'project' && st.stage) return box.replaceChildren(...stagePanel(stageOf(st.stage)));
  box.replaceChildren(el('div', { class: 'help' },
    el('h2', {}, viewName()),
    el('p', {}, inMaster() ? 'Las hojas de las que tira todo (proyectos, master pencil, crew, fechas) y las plantillas. Lo marcado como «Propuesta» todavía no está ahí. Una hoja se abre para ver sus pestañas.' : st.level === 'drive' ? 'Dónde vive cada cosa: divisiones, plantillas y las carpetas que guardan los proyectos.' : 'Las carpetas que recibe cada proyecto. El color dice en qué etapa aparecen.'),
    el('ul', {},
      el('li', {}, 'Haz clic en una carpeta para explicar qué va dentro.'),
      el('li', {}, 'Pulsa ', ui('plus'), ' para añadir subcarpetas o archivos de ejemplo.'),
      el('li', {}, 'Arrastra una carpeta sobre otra para moverla.'),
      el('li', {}, 'Elige una etapa a la izquierda para ver cómo está el proyecto en ese momento.')),
    el('h3', {}, 'Teclado'),
    el('dl', {}, ...[['Nueva carpeta', 'N'], ['Cambiar nombre', '↩'], ['Eliminar', '⌫'], ['Duplicar', '⌘D'], ['Subir o bajar', '⌥↑ ⌥↓'], ['Deshacer', '⌘Z']].flatMap(([a, b]) => [el('dt', {}, a), el('dd', {}, b)]))));
}
function closeButton() { return el('button', { class: 'btn icon close', 'aria-label': 'Cerrar detalles', onclick: () => { selected = null; if (innerWidth < 760) st.stage = null; render(); } }, ui('x')); }
function nodePanel({ node: n, parent }) {
  const folder = n.type === 'folder', idx = indexTree(tree()), out = [];
  const name = el('input', { value: n.name, maxlength: 120, 'aria-label': 'Nombre' });
  liveText(name, v => { n.name = v.trim() || 'Sin nombre'; });
  const desc = el('textarea', { rows: 5, placeholder: folder ? 'Qué se guarda aquí, quién lo usa, qué no va aquí…' : 'Para qué sirve este archivo y quién lo rellena…' });
  desc.value = n.desc;
  liveText(desc, v => { n.desc = v; });
  out.push(el('div', { class: 'title' }, fileIcon(n.type, nodeColor(n)), el('span', {}, TYPES[n.type]), closeButton()));
  const eg = el('small', { class: 'eg' }), showEg = () => { eg.textContent = hasTokens(doc, name.value) ? `Ejemplo: ${exampleName(doc, name.value, st.level === 'project' ? st.stage : null)}` : ''; };
  name.addEventListener('input', showEg); showEg();
  if (pending(n)) out.push(el('div', { class: 'notice' }, el('p', {}, el('b', {}, 'Sitio propuesto. '), `Hoy: ${n.today}`), el('button', { class: 'btn', onclick: () => change(() => { n.ok = true; }, 'Sitio confirmado.') }, ui('check'), 'Confirmar este sitio')));
  out.push(field('Nombre', name, parent ? null : st.level === 'project' ? 'Es el modelo de nombre de todos los proyectos.' : null));
  out.push(el('div', { class: 'pieces' }, el('span', {}, 'Insertar pieza'), el('div', {}, ...doc.naming.tokens.map(t => el('button', { class: 'tok', title: t.desc, onmousedown: ev => ev.preventDefault(), onclick: () => {
    if (document.activeElement !== name) { name.focus(); name.setSelectionRange(name.value.length, name.value.length); }
    name.setRangeText(`{${t.name}}`, name.selectionStart, name.selectionEnd, 'end'); name.dispatchEvent(new Event('input'));
  } }, t.name))), eg));
  out.push(field(folder ? 'Qué va dentro' : 'Para qué sirve', desc));
  if (!folder && n.type !== 'tab') {
    const s = el('select', { disabled: n.children.length > 0, onchange: () => change(() => { n.type = s.value; }) }, ...FILES.map(t => el('option', { value: t }, TYPES[t])));
    s.value = n.type; out.push(field('Tipo de archivo', s, n.children.length ? 'Tiene pestañas, así que no se puede cambiar.' : null));
  }
  if (st.level === 'project' && parent) {
    const from = stageIndex(doc, n.stage);
    out.push(el('fieldset', { class: 'field track' }, el('legend', {}, 'Aparece desde'),
      ...doc.stages.map((s, i) => {
        const r = el('input', { type: 'radio', name: 'stage', value: s.id, onchange: () => { chooseStage(n.id, s.id); $('inspector').querySelector('input[name=stage]:checked')?.focus(); } });
        r.checked = i === from;
        const l = el('label', { class: i >= from ? 'on' : '' }, r, el('span', { class: 'bead' }), el('span', { class: 'lbl' }, s.name), el('small', {}, i === from ? 'aparece aquí' : i > from ? 'sigue' : 'todavía no existe'));
        l.style.setProperty('--c', s.color);
        return l;
      })));
  }
  if (st.level === 'drive' && folder && parent) {
    out.push(el('fieldset', { class: 'field checks' }, el('legend', {}, 'Guarda los proyectos que están en'),
      ...doc.stages.map(s => {
        const c = el('input', { type: 'checkbox', onchange: () => change(() => { const h = new Set(n.holds || []); c.checked ? h.add(s.id) : h.delete(s.id); n.holds = doc.stages.map(x => x.id).filter(x => h.has(x)); }) });
        c.checked = (n.holds || []).includes(s.id);
        return el('label', {}, c, dot(s.color), s.name);
      }), el('small', {}, 'Márcalo si las carpetas de proyecto se guardan aquí.')));
  }
  if (parent) {
    const s = el('select', { onchange: () => moveTo(n.id, s.value) });
    for (const [id, x] of idx) if (canHold(x.node, n.type) && !contains(n, id)) s.append(el('option', { value: id }, '\u2003'.repeat(x.depth) + plain(x.node.name)));
    s.value = parent.id; out.push(field('Está dentro de', s));
  }
  const act = (text, icon, run, cls = '') => el('button', { class: 'btn ' + cls, onclick: ev => run(ev.currentTarget) }, ui(icon), text);
  if (folder) out.push(el('div', { class: 'pair' }, act('Subcarpeta', 'folder-plus', () => addNode(n.id, 'folder')), act('Archivo', 'file-plus', b => openMenu(b, addItems(n.id).slice(2)))));
  if (n.type === 'sheet') out.push(el('div', { class: 'pair' }, act('Pestaña', 'plus', () => addNode(n.id, 'tab'))));
  if (parent) out.push(el('div', { class: 'pair end' }, act('Duplicar', 'copy', () => duplicate(n.id)), act('Eliminar', 'trash-2', () => removeNode(n.id), 'danger')));
  return out;
}
function stagePanel(s) {
  const i = stageIndex(doc, s.id), name = el('input', { value: s.name, maxlength: 40 }), desc = el('textarea', { rows: 4, placeholder: 'Cuándo empieza esta etapa y qué pasa en ella…' });
  desc.value = s.desc;
  liveText(name, v => { s.name = v.trim() || 'Sin nombre'; }); liveText(desc, v => { s.desc = v; });
  const list = [];
  walk(doc.trees.project, (n, p) => { if (p && n.stage === s.id) list.push(n); });
  const btn = (text, icon, run, off, cls = '') => el('button', { class: 'btn ' + cls, disabled: off, onclick: run }, ui(icon), text);
  return [
    el('div', { class: 'title' }, dot(s.color), el('span', {}, `Etapa ${i + 1} de ${doc.stages.length}`), closeButton()),
    field('Nombre', name), field('Cuándo empieza', desc),
    el('fieldset', { class: 'field' }, el('legend', {}, 'Color'), el('div', { class: 'swatches' }, ...COLORS.map((c, k) => {
      const b = el('button', { type: 'button', 'aria-label': `Color ${k + 1}`, 'aria-pressed': String(c === s.color), onclick: () => change(() => { s.color = c; }) }); b.style.background = c; return b;
    }))),
    el('div', { class: 'pair' }, btn('Antes', 'arrow-up', () => shiftStage(s.id, -1), i === 0), btn('Después', 'arrow-down', () => shiftStage(s.id, 1), i === doc.stages.length - 1)),
    el('div', { class: 'field' }, el('span', {}, 'Se añade en esta etapa'), list.length
      ? el('ul', { class: 'adds' }, ...list.map(n => el('li', {}, el('button', { onclick: () => { let e = indexTree(tree()).get(n.id); while ((e = e.parent && indexTree(tree()).get(e.parent.id))) closed.delete(e.node.id); select(n.id, true); } }, fileIcon(n.type, s.color), plain(n.name)))))
      : el('small', {}, 'Nada todavía. Lo que crees mientras ves esta etapa se añadirá aquí.')),
    el('div', { class: 'pair end' }, btn('Eliminar etapa', 'trash-2', () => {
      const n = list.length; st.stage = null;
      change(() => removeStage(doc, s.id), h => `Etapa «${s.name}» eliminada.${n ? ` Sus carpetas y archivos pasan a ${h.name}.` : ''}`);
    }, doc.stages.length < 2, 'danger')),
  ];
}

/* ---------- Barra superior, exportar e importar ---------- */
function renderBar() {
  $('btn-undo').disabled = !undo.length; $('btn-redo').disabled = !redo.length;
  const names = st.page === 'names';
  $('view-map').setAttribute('aria-pressed', !names && st.view === 'map'); $('view-list').setAttribute('aria-pressed', !names && st.view === 'list');
  $('zoom').hidden = names || st.view !== 'map'; $('btn-example').hidden = names; $('btn-example').setAttribute('aria-pressed', !!st.example);
  if (names) return $('caption').replaceChildren(el('strong', {}, 'Nombres'), ` ${doc.naming.tokens.length} piezas`);
  let total = 0, fresh = 0, bare = 0, files = 0;
  walk(tree(), (n, p) => { if (FILES.includes(n.type) && shown(n)) files++; if (n.type === 'folder' && p && shown(n)) { total++; if (isNew(n)) fresh++; if (!n.desc.trim()) bare++; } });
  const where = st.level === 'drive' ? viewName() : st.stage ? `Proyecto en ${stageOf(st.stage).name}` : 'Proyecto, todas las etapas';
  $('caption').replaceChildren(el('strong', {}, where), ` ${total} ${total === 1 ? 'carpeta' : 'carpetas'}, ${files} ${files === 1 ? 'archivo' : 'archivos'}${st.stage && st.level === 'project' ? `, ${fresh} ${fresh === 1 ? 'carpeta nueva' : 'carpetas nuevas'} en esta etapa` : ''}${bare ? `, ${bare} ${bare === 1 ? 'carpeta' : 'carpetas'} sin explicar` : ''}`);
}
function render() { renderCanvas(); renderSidebar(); renderInspector(); renderBar(); }
function setView(v) { finishRename(); st.page = null; st.view = v; needFit = true; saveUI(); render(); }
$('view-map').onclick = () => setView('map'); $('view-list').onclick = () => setView('list');
$('btn-example').onclick = () => { finishRename(); st.example = !st.example; needFit = true; saveUI(); render(); };
$('btn-undo').onclick = () => travel(undo, redo); $('btn-redo').onclick = () => travel(redo, undo);
$('z-in').onclick = () => zoomAt(1.2); $('z-out').onclick = () => zoomAt(1 / 1.2); $('z-val').onclick = () => zoomAt(1 / cam.z); $('z-fit').onclick = () => fit();
$('btn-side').onclick = () => document.body.classList.toggle('side-open');
$('btn-more').onclick = e => openMenu(e.currentTarget, [
  { label: 'Abrir un XML…', icon: ui('upload'), run: () => $('file').click() },
  { label: 'Abrir todas las carpetas', icon: ui('list-tree'), run: () => { closed.clear(); needFit = true; saveUI(); render(); } }, '-',
  { label: 'Volver a la estructura original', icon: ui('rotate-ccw'), danger: true, run: () => { st.stage = null; selected = null; needFit = true; change(() => { doc = normalize(baseline()); }, 'Has vuelto a la estructura original.'); } },
]);
$('file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try { const d = fromXML(await f.text()); st.stage = null; selected = null; needFit = true; change(() => { doc = d; }, `«${f.name}» abierto.`); }
  catch (err) { toast(err.message || 'No se ha podido leer el archivo.'); }
};
const PLURAL = { nueva: ['nueva', 'nuevas'], eliminada: ['eliminada', 'eliminadas'], renombrada: ['renombrada', 'renombradas'], movida: ['movida', 'movidas'], 'cambio-etapa': ['con otra etapa', 'con otra etapa'], explicada: ['con explicación nueva', 'con explicación nueva'] };
$('btn-export').onclick = () => {
  finishRename();
  $('x-author').value = doc.author; $('x-note').value = doc.note;
  const c = diffDoc(doc), parts = Object.entries(PLURAL).map(([k, w]) => [c.filter(x => x.kind === k).length, w]).filter(([n]) => n).map(([n, w]) => `${n} ${w[n === 1 ? 0 : 1]}`);
  const stages = c.filter(x => x.kind.startsWith('etapa')).length;
  const names = c.filter(x => /^(pieza|reglas)/.test(x.kind)).length;
  if (names) parts.push(`${names} ${names === 1 ? 'cambio' : 'cambios'} en las reglas de nombres`);
  if (stages) parts.push(`${stages} ${stages === 1 ? 'cambio' : 'cambios'} en las etapas`);
  $('x-summary').textContent = parts.length ? `Cambios en carpetas y archivos: ${parts.join(', ')}.` : 'Todavía no has cambiado nada de la estructura original.';
  $('export').showModal();
};
$('x-author').oninput = e => { doc.author = e.target.value; save(); };
$('x-note').oninput = e => { doc.note = e.target.value; save(); };
$('x-save').onclick = () => {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  const url = URL.createObjectURL(new Blob([toXML(doc, d)], { type: 'application/xml' }));
  const a = el('a', { href: url, download: `estructura-carpetas-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.xml` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  $('export').close(); toast('XML descargado. Ya puedes enviarlo.');
};
$('x-copy').onclick = async () => {
  try { await navigator.clipboard.writeText(toXML(doc)); $('export').close(); toast('XML copiado.'); }
  catch { $('export').close(); toast('No se ha podido copiar. Usa Descargar XML.'); }
};

/* ---------- Teclado ---------- */
addEventListener('keydown', e => {
  if ($('export').open || !$('menu').hidden) return;
  const typing = e.target.closest('input:not([type=radio]):not([type=checkbox]),textarea,select'), cmd = e.metaKey || e.ctrlKey, k = e.key;
  if (cmd && k.toLowerCase() === 'z' && !typing) { e.preventDefault(); return e.shiftKey ? travel(redo, undo) : travel(undo, redo); }
  if (typing || !$('canvas').contains(e.target)) return;
  const c = cur();
  if (!c) return;
  const n = c.node, order = [];
  walkShown(tree(), x => order.push(x));
  const i = order.indexOf(n), go = x => x && select(x.id, true);
  if (cmd) { if (k.toLowerCase() === 'd') { e.preventDefault(); duplicate(n.id); } else if (k === 'Backspace') { e.preventDefault(); removeNode(n.id); } return; }
  if (e.target.closest('button')) return;
  if (e.altKey && (k === 'ArrowUp' || k === 'ArrowDown')) shift(n.id, k === 'ArrowUp' ? -1 : 1);
  else if (k === 'ArrowDown') go(order[i + 1]);
  else if (k === 'ArrowUp') go(order[i - 1]);
  else if (k === 'ArrowRight') { if (closed.has(n.id)) toggle(n.id); else go(kidsOf(n)[0]); }
  else if (k === 'ArrowLeft') { if (kidsOf(n).length) toggle(n.id); else go(c.parent); }
  else if (k === 'Enter') rename(n.id);
  else if (k === 'Backspace' || k === 'Delete') removeNode(n.id);
  else if (k === 'Escape') { selected = null; render(); }
  else if (k.toLowerCase() === 'n') n.type === 'tab' ? addNode(c.parent.id, 'tab') : addNode(n.type === 'folder' ? n.id : c.parent.id, 'folder');
  else return;
  e.preventDefault();
});
addEventListener('resize', () => { closeMenu(); });
/* La misma página abierta en otra pestaña: se queda con lo último guardado. */
addEventListener('storage', e => { if (e.key === KEY && e.newValue) { doc = load(); undo = []; redo = []; if (st.stage && !stageOf(st.stage)) st.stage = null; if (selected && !cur()) selected = null; editing = null; render(); } });
render();
