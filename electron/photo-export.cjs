const fs = require('node:fs/promises');
const { COPYFILE_EXCL } = require('node:fs').constants;
const path = require('node:path');

async function exportPhotos(directory, photos, includeRaw) {
 let completed = 0;
 let rawCount = 0;
 for (const photo of photos) {
  const files = photo.files.filter(file => !file.raw || includeRaw);
  const base = path.parse(photo.name).name;
  for (let suffix = 0; ; suffix++) {
   if (suffix === 10000) throw Error('同名文件过多，请选择其他输出目录');
   const stem = suffix ? `${base}_${suffix}` : base;
   const copied = [];
   try {
    for (const file of files) {
     const destination = path.join(directory, stem + path.extname(file.path));
     await fs.copyFile(file.path, destination, COPYFILE_EXCL);
     copied.push(destination);
    }
    completed++;
    rawCount += files.filter(file => file.raw).length;
    break;
   } catch (error) {
    await Promise.all(copied.map(destination => fs.unlink(destination)));
    if (error.code !== 'EEXIST') {
     throw Error(`已导出 ${completed} 张照片，无法继续复制 ${photo.name}：${error.message}`);
    }
   }
  }
 }
 return { completed, rawCount };
}

module.exports = { exportPhotos };
