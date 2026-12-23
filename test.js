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
d = fresh(); r = M.setStage(d, 'p-admin', 'wrap'); assert.equal(r.inside, 4); sane(d);
r = M.setStage(d, 'p-admin', 'bidding'); assert.equal(get(d, 'p-altas').node.stage, 'bidding'); sane(d);
d = fresh(); M.setStage(d, 'p-prod', 'approved'); assert.equal(get(d, 'p-pencil').node.stage, 'approved'); sane(d);
// mover
d = fresh(); assert.equal(M.moveNode(d.trees.project, 'p-prod', 'p-arte'), false, 'no dentro de sí misma');
assert.equal(M.moveNode(d.trees.project, 'p-root', 'p-arte'), false); assert.equal(M.moveNode(d.trees.project, 'p-arte', 'p-pencil'), false, 'no dentro de un archivo');
assert.ok(M.moveNode(d.trees.project, 'p-brief', 'p-admin')); M.normalize(d); assert.equal(get(d, 'p-brief').node.stage, 'approved'); sane(d);
d = fresh(); M.moveNode(d.trees.project, 'p-brief', 'p-root', 2); assert.deepEqual(d.trees.project.children.map(c => c.id).slice(0, 3), ['p-est', 'p-brief', 'p-prod']);
// etapas
d = fresh(); assert.equal(M.removeStage(d, 'approved').id, 'wrap'); assert.equal(get(d, 'p-arte').node.stage, 'wrap'); assert.deepEqual(get(d, 'd-ser-active', 'drive').node.holds, []); sane(d);
M.removeStage(d, 'wrap'); assert.equal(M.removeStage(d, 'bidding'), null); sane(d);
d = fresh(); d.stages.reverse(); M.normalize(d); sane(d);
// XML
d = fresh(); d.note = 'a & b <c> "d"\nfin\u0001'; get(d, 'p-arte').node.name = 'ARTE & <SET>'; d.trees.drive.children.splice(1, 1);
const x = M.toXML(d); assert.ok(!/\u0001/.test(x)); assert.ok(x.includes('ARTE &amp; &lt;SET&gt;')); assert.ok(x.includes('clase="renombrada"')); assert.equal((x.match(/clase="eliminada"/g) || []).length, 5);
console.log('OK');
