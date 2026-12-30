const fs = require('node:fs/promises');
const path = require('node:path');

function createThumbnailService({directory, createImage, concurrency = 2}) {
 if (!Number.isInteger(concurrency) || concurrency < 1) throw Error('Invalid concurrency');
 const queue = [], pending = new Map(), idle = [];
 let active = 0, closing = false;
 async function generate(file) {
  const target = path.join(directory(), file.id + '.jpg');
  try { return await fs.readFile(target); } catch {}
  const image = await createImage(file.path, {width:400, height:280});
  if (image.isEmpty()) throw Error('No thumbnail');
  const bytes = image.toJPEG(80);
  // Cache failures should not prevent displaying a successfully decoded image.
  await fs.mkdir(path.dirname(target), {recursive:true})
   .then(() => fs.writeFile(target, bytes)).catch(() => {});
  return bytes;
 }
 function pump() {
  while (!closing && active < concurrency && queue.length) {
   const job = queue.shift();
   active++;
   generate(job.file).then(job.resolve, job.reject).finally(() => {
    active--;
    pump();
    if (!active && !queue.length) for (const resolve of idle.splice(0)) resolve();
   });
  }
 }
 function get(file) {
  if (closing) return Promise.reject(Error('程序正在关闭'));
  if (pending.has(file.id)) return pending.get(file.id);
  const promise = new Promise((resolve, reject) => queue.push({file, resolve, reject}));
  pending.set(file.id, promise);
  promise.finally(() => pending.delete(file.id)).catch(() => {});
  pump();
  return promise;
 }
 async function close() {
  closing = true;
  for (const job of queue.splice(0)) job.reject(Error('程序正在关闭'));
  if (active) await new Promise(resolve => idle.push(resolve));
 }
 return {get, close};
}
module.exports = {createThumbnailService};
