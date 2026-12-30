const fs = require('node:fs/promises');
const path = require('node:path');
const {randomUUID} = require('node:crypto');

// Serialize each destination independently. A failed save must not block later saves.
function createJsonStore() {
 const pending = new Map();
 const failures = new Map();
 function write(file, value) {
  const snapshot = JSON.stringify(value);
  const operation = (pending.get(file) || Promise.resolve()).catch(() => {}).then(async () => {
   const temporary = `${file}.${randomUUID()}.tmp`;
   try {
    await fs.mkdir(path.dirname(file), {recursive:true});
    await fs.writeFile(temporary, snapshot, {flag:'wx'});
    await fs.rename(temporary, file);
    failures.delete(file);
   } catch (error) {
    failures.set(file, error);
    throw error;
   } finally {
    await fs.unlink(temporary).catch(() => {});
   }
  });
  pending.set(file, operation);
  operation.finally(() => {
   if (pending.get(file) === operation) pending.delete(file);
  }).catch(() => {});
  return operation;
 }
 async function flush() {
  while (pending.size) await Promise.allSettled([...pending.values()]);
  if (failures.size) throw new AggregateError([...failures.values()], '保存失败');
 }
 return {write, flush};
}
module.exports = {createJsonStore};
