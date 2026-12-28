import { softenLogoRepair } from './reviewed-repair.mjs';
// Reuses the Admin's tested pixel cleanup, before resizing. Originals untouched.
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir, mkdtemp } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';
const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(path.join(root,'apps/admin/package.json'));
const sharp = require('sharp'), ts = require('typescript');
const [manifestPath, output, reviewedPath] = process.argv.slice(2);
if (!manifestPath || !output) throw new Error('Usage: node prepare-images.mjs manifest.json output-directory');
const rows = JSON.parse(await readFile(manifestPath,'utf8'));
const modules = await mkdtemp(path.join(os.tmpdir(),'parivar-clean-'));
const sdk = pathToFileURL(path.join(root,'apps/admin/node_modules/@pilio/gemini-watermark-remover/src/sdk/image-data.js')).href;
for (const name of ['types','locatedLogo','starLogo','cleanPixels']) {
 const source = await readFile(path.join(root,`apps/admin/src/features/image-processing/gemini/${name}.ts`),'utf8');
 const compiled = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
  .replaceAll("'./types'","'./types.mjs'").replaceAll("'./locatedLogo'","'./locatedLogo.mjs'").replaceAll("'./starLogo'","'./starLogo.mjs'")
  .replaceAll("'@pilio/gemini-watermark-remover/image-data'",JSON.stringify(sdk));
 await writeFile(path.join(modules,name+'.mjs'),compiled);
}
const {cleanGeminiPixels} = await import(pathToFileURL(path.join(modules,'cleanPixels.mjs')).href);
await mkdir(output,{recursive:true});
const reviewed = reviewedPath ? JSON.parse(await readFile(reviewedPath,'utf8')) : null;
const { repairLocatedLogo, resizeLogoTemplate } = await import(pathToFileURL(path.join(modules,'locatedLogo.mjs')).href);
const { createWatermarkEngine } = await import(sdk);
const alpha = reviewed ? await (await createWatermarkEngine()).getAlphaMap(96) : null;
const results=[];
for (const row of rows) {
 try {
  const {data,info} = await sharp(row.sourceFile,{limitInputPixels:20_000_000}).rotate().ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const input = {data:new Uint8ClampedArray(data),width:info.width,height:info.height};
  let cleaned, cleanup;
  if (reviewed) {
   const review = reviewed[row.code];
   if (!review || review.sourceSha256 !== row.sourceSha256) throw new Error('Reviewed source does not match.');
   if (review.region) {
    const repaired = repairLocatedLogo(input,review.region,alpha);
    if (!repaired) throw new Error('Reviewed logo repair failed.');
    cleaned = softenLogoRepair(input,repaired,review.region,alpha,resizeLogoTemplate);
    cleanup = 'reviewed-region-repaired';
   } else cleanup = 'visually-no-gemini-logo';
  } else cleaned = await cleanGeminiPixels(input);
  const result = cleaned ?? input;
  const imageFile = path.join(path.resolve(output),row.code+'.webp');
  // Same 8:9 card ratio, background fills the canvas. No rembg/Photoroom.
  await sharp(Buffer.from(result.data),{raw:{width:result.width,height:result.height,channels:4}})
   .resize(1440,1620,{fit:'cover',position:'centre'}).webp({quality:92}).toFile(imageFile);
  results.push({...row,imageFile,cleanup:cleanup ?? (cleaned ? 'removed' : 'unchanged'),sourceWidth:info.width,sourceHeight:info.height});
 } catch {
  results.push({...row,cleanup:'failed'});
 }
 await writeFile(path.join(output,'manifest.json'),JSON.stringify(results,null,2)+'\n');
 console.log(`${row.code}: ${results.at(-1).cleanup}`);
}
// Contact sheets include original bottom-right crops beside the cleaned crops.
for(let start=0;start<results.length;start+=20){
 const tiles=[];
 for(const [i,row] of results.slice(start,start+20).entries()){
  if(!row.imageFile)continue;
  const original=await sharp(row.sourceFile).metadata();
  const crop=await sharp(row.sourceFile).extract({left:Math.floor(original.width*.7),top:Math.floor(original.height*.7),width:original.width-Math.floor(original.width*.7),height:original.height-Math.floor(original.height*.7)}).resize(140,150,{fit:'contain'}).toBuffer();
  const clean=await sharp(row.imageFile).extract({left:1008,top:1134,width:432,height:486}).resize(140,150,{fit:'contain'}).toBuffer();
  const full=await sharp(row.imageFile).resize(110,150,{fit:'contain'}).toBuffer();
  const label=Buffer.from(`<svg width="400" height="25"><rect width="400" height="25" fill="white"/><text x="8" y="17" font-size="14">${row.code} ${row.cleanup}</text></svg>`);
  tiles.push({input:full,left:0,top:i*180},{input:crop,left:112,top:i*180},{input:clean,left:255,top:i*180},{input:label,left:0,top:i*180+150});
 }
 await sharp({create:{width:400,height:results.slice(start,start+20).length*180,channels:3,background:'white'}}).composite(tiles).png().toFile(path.join(output,`review-${start/20+1}.png`));
}
console.log(JSON.stringify(results.reduce((a,r)=>(a[r.cleanup]=(a[r.cleanup]??0)+1,a),{})));
