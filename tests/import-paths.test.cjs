const test=require('node:test');const assert=require('node:assert/strict');const path=require('node:path');
const {resolveImportPaths}=require('../electron/import-paths.cjs');
test('normal folders and shortcut targets resolve to a deduplicated import root',async()=>{
 const shortcut=path.join(__dirname,'camera.lnk');const result=await resolveImportPaths([shortcut,__dirname],()=>({target:__dirname}));assert.deepEqual(result.paths,[__dirname]);assert.equal(result.warnings.length,0);
});
test('broken shortcuts and loops report warnings while keeping valid folders',async()=>{
 const first=path.join(__dirname,'a.lnk'),second=path.join(__dirname,'b.lnk');const result=await resolveImportPaths([first,__dirname],file=>({target:file===first?second:first}));assert.deepEqual(result.paths,[__dirname]);assert.equal(result.warnings.length,1);const broken=await resolveImportPaths([first],()=>({target:''}));assert.equal(broken.paths.length,0);assert.equal(broken.warnings.length,1);
});
