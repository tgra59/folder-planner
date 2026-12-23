/* node test.js */
const assert = require('node:assert/strict'), M = require('./model.js');
const fresh = () => M.normalize(M.baseline());
const get = (d, id, l = 'project') => M.indexTree(d.trees[l]).get(id);
let d = fresh();
assert.equal(M.diffDoc(d).length, 0, 'sin cambios al empezar');
// solo gana carpetas: lo de dentro nunca aparece antes que lo de fuera
const sane = d => M.walk(d.trees.project, (n, p) => p && assert.ok(M.stageIndex(d, n.stage) >= M.stageIndex(d, p.stage), n.name));
sane(d);
let r = M.setStage(d, 'p-altas', 'bidding'); assert.equal(r.above, 1); assert.equal(get(d, 'p-admin').node.stage, 'bidding'); assert.equal(get(d, 'p-cierre').node.stage, 'approved'); sane(d);
d = fresh(); r = M.setStage(d, 'p-admin', 'completed'); assert.equal(r.inside, 4); sane(d);
r = M.setStage(d, 'p-admin', 'bidding'); assert.equal(get(d, 'p-altas').node.stage, 'bidding'); sane(d);
d = fresh(); M.setStage(d, 'p-prod', 'approved'); assert.equal(get(d, 'p-pencil').node.stage, 'approved'); sane(d);
// mover
d = fresh(); assert.equal(M.moveNode(d.trees.project, 'p-prod', 'p-arte'), false, 'no dentro de sí misma');
assert.equal(M.moveNode(d.trees.project, 'p-root', 'p-arte'), false); assert.equal(M.moveNode(d.trees.project, 'p-arte', 'p-pencil'), false, 'no dentro de un archivo');
assert.ok(M.moveNode(d.trees.project, 'p-brief', 'p-admin')); M.normalize(d); assert.equal(get(d, 'p-brief').node.stage, 'approved'); sane(d);
d = fresh(); M.moveNode(d.trees.project, 'p-brief', 'p-root', 2); assert.deepEqual(d.trees.project.children.map(c => c.id).slice(0, 3), ['p-est', 'p-brief', 'p-prod']);
// etapas
d = fresh(); assert.equal(M.removeStage(d, 'approved').id, 'completed'); assert.equal(get(d, 'p-arte').node.stage, 'completed'); assert.deepEqual(get(d, 'd-ser-active', 'drive').node.holds, []); sane(d);
M.removeStage(d, 'completed'); assert.equal(M.removeStage(d, 'bidding'), null); sane(d);
d = fresh(); d.stages.reverse(); M.normalize(d); sane(d);
// XML
d = fresh(); d.note = 'a & b <c> "d"\nfin\u0001'; get(d, 'p-arte').node.name = 'ARTE & <SET>'; d.trees.drive.children = d.trees.drive.children.filter(c => c.id !== 'd-nac');
const x = M.toXML(d); assert.ok(!/\u0001/.test(x)); assert.ok(x.includes('ARTE &amp; &lt;SET&gt;')); assert.ok(x.includes('clase="renombrada"')); assert.equal((x.match(/clase="eliminada"/g) || []).length, 5);
// pestañas: solo dentro de hojas de cálculo
d = fresh(); const D = d.trees.drive;
assert.equal(M.moveNode(D, 'd-tab-pencil', 'd-master'), false); assert.equal(M.moveNode(D, 'd-crew', 'd-projects'), false); assert.ok(M.moveNode(D, 'd-tab-pencil', 'd-crew'));
assert.ok(M.toXML(d).includes('<pestana id="d-tab-pencil"'));
// un trabajo de la versión 1 recibe lo nuevo sin perder lo suyo
d = fresh(); delete d.v; const mm = M.indexTree(d.trees.drive).get('d-master').node; mm.children = mm.children.filter(c => !['d-review', 'd-lib', 'd-dates'].includes(c.id)); mm.children[0].children = []; mm.name = 'MIO';
M.migrate(d); assert.ok(get(d, 'd-tab-pencil', 'drive')); assert.ok(get(d, 'd-lib', 'drive')); assert.ok(!get(d, 'd-dates', 'drive')); assert.equal(get(d, 'd-master', 'drive').node.name, 'MIO');
console.log('OK');
// nombres
d = fresh(); const root = () => d.trees.project.name;
assert.equal(M.exampleName(d, root()), '261030 - VERANO EN MADRID'); assert.equal(M.exampleName(d, root(), 'bidding'), 'P26-014 - VERANO EN MADRID');
assert.equal(M.exampleName(d, '{NO EXISTE} {'), '{NO EXISTE} {');
assert.ok(M.renameToken(d, 't-code', ' {nº job} ')); assert.equal(root(), '{Nº JOB} - {TÍTULO}'); assert.equal(M.renameToken(d, 't-code', 'TÍTULO'), false);
M.removeToken(d, 't-title'); assert.equal(root(), '{Nº JOB} - TÍTULO');
// versión 2 → 3: nombres antiguos, nombres propios y plantillas nuevas
d = fresh(); d.v = 2; delete d.naming; get(d, 'p-root').node.name = 'CÓDIGO - TÍTULO'; get(d, 'p-pencil').node.name = 'MI PENCIL';
d.trees.drive.children = d.trees.drive.children.filter(c => c.id !== 'd-lib-root'); get(d, 'd-templates', 'drive').node.children = [];
M.normalize(M.migrate(d)); assert.equal(root(), '{CÓDIGO} - {TÍTULO}'); assert.equal(get(d, 'p-pencil').node.name, 'MI PENCIL');
assert.equal(get(d, 'd-td', 'drive').node.children.length, 7); assert.ok(get(d, 'd-lib-hotels', 'drive')); assert.ok(!get(d, 'd-t-pencil', 'drive'), 'lo borrado sigue borrado'); sane(d);
const ids = []; for (const l of ['drive', 'project']) M.walk(fresh().trees[l], n => ids.push(n.id)); assert.equal(new Set(ids).size, ids.length, 'ids únicos');
assert.equal(M.diffDoc(fresh()).length, 0);
console.log('OK nombres');
// versión 3 → 4: Wrap pasa a Completed
d = fresh(); d.v = 3; d.stages[2] = { ...d.stages[2], id: 'wrap', name: 'Wrap' }; get(d, 'p-post').node.stage = 'wrap'; get(d, 'd-ser-wrap', 'drive').node.holds = ['wrap']; get(d, 'd-ser-wrap', 'drive').node.name = '3. WRAP'; get(d, 'd-nac-wrap', 'drive').node.name = 'MIO';
M.normalize(M.migrate(d)); assert.deepEqual(d.stages.map(s => s.name), ['Bidding', 'Approved', 'Completed']); assert.equal(get(d, 'p-post').node.stage, 'completed');
assert.deepEqual(get(d, 'd-ser-wrap', 'drive').node.holds, ['completed']); assert.equal(get(d, 'd-ser-wrap', 'drive').node.name, '3. COMPLETED'); assert.equal(get(d, 'd-nac-wrap', 'drive').node.name, 'MIO');
console.log('OK etapas');
