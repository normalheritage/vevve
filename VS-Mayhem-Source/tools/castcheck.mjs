/** Verifies registration and animation with tiny colour swatches. No character
 * art from the original game is required or written into the project. */
import {createServer} from 'node:http';
import path from 'node:path';
import {pipeline} from 'node:stream/promises';
import {chromium} from 'playwright';
import {build} from 'esbuild';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {createCanvas} from '@napi-rs/canvas';
const lib=await build({entryPoints:['lib/characters.ts'],format:'iife',bundle:true,globalName:'checks',write:false});
const image=createCanvas(36,16);
const g=image.getContext('2d');
const colors=['#dd1122','#11cc33','#3355cc','#ffff00','#ce00ee','#ed8513'];
colors.forEach((color,n)=>{g.fillStyle=color;g.fillRect(n*6,0,6,6);});
g.fillStyle='#663322';g.fillRect(0,8,4,8);
const png=image.toBuffer('image/png');
const atlas='<TextureAtlas imagePath="BOYFRIEND.png">'+['BF idle dance','BF NOTE LEFT','BF NOTE DOWN','BF NOTE UP','BF NOTE RIGHT','BF NOTE LEFT MISS'].map((name,n)=>
  '<SubTexture name="'+name+'0000" x="'+(n*6)+'" y="0" width="6" height="6" frameX="-3" frameY="-6" frameWidth="12" frameHeight="12"/>'
).join('')+'</TextureAtlas>';
const maps={ATLAS:{SPRITES:[
  {SPRITE:{name:'A',x:0,y:0,w:6,h:6}},
  {SPRITE:{name:'B',x:6,y:0,w:6,h:6}},
  {SPRITE:{name:'C',x:0,y:8,w:4,h:8,rotated:true}}
]}};
const animation={
  AN:{SN:'main',TL:{L:[
    {FR:[{I:0,DU:1,N:'danceLeft'},{I:1,DU:1,N:'danceRight'},{I:2,DU:1,N:'GF Fear'}]},
    {FR:[{I:0,DU:2,E:[{SI:{SN:'loop',LP:'LP',FF:0,MX:[1,0,0,1,52,-39]}}]},
      {I:2,DU:1,E:[{ASI:{N:'C',MX:[1,0,0,1,54,-39]}}]}]}
  ]}},
  SD:{S:[{SN:'loop',TL:{L:[{FR:[{I:0,DU:1,E:[{ASI:{N:'A',MX:[1,0,0,1,2,0]}}]},
    {I:1,DU:1,E:[{ASI:{N:'B',M3D:[1,0,0,0,0,1,0,0,0,0,1,0,2,0,0,1]}}]}]}]}}]}
};
const verbose={ANIMATION:{TIMELINE:{LAYERS:[{Frames:[{index:0,duration:1,name:'GF Dancing Beat',
  elements:[{SYMBOL_Instance:{SYMBOL_name:'nested',Matrix:[1,0,0,1,-22,11]}}]}]}]}},
  SYMBOL_DICTIONARY:{Symbols:[{SYMBOL_name:'nested',TIMELINE:{LAYERS:[{Frames:[
    {index:0,duration:1,elements:[{ATLAS_SPRITE_instance:{name:'A',Matrix3D:{m00:1,m01:0,m10:0,m11:1,m30:6,m31:2}}}]}
  ]}]}}]}};
const zip=new JSZip();
const base='mygame/shared/images/characters/';
zip.file(base+'BOYFRIEND.png',png);
zip.file(base+'BOYFRIEND.xml',atlas);
zip.file(base+'gf/Animation.json',JSON.stringify(animation));
zip.file(base+'gf/spritemap1.json',JSON.stringify(maps));
zip.file(base+'gf/spritemap1.png',png);
zip.file(base+'somebody-else/Animation.json','ignore this text');
zip.file('mygame/shared/images/resultScreen/results-bf/resultsGREAT/gf/Animation.json','wrong Girlfriend!');
zip.file('mygame/other/gf/Animation.json','unused variant');
zip.file('unrelated/file.txt','do not store');
// Keep a large unrelated entry *stored* so that reading the entire ZIP into
// browser memory would exceed the old import limit. Stream directly to disk.
const fixture=path.resolve('out/cast-test.zip');
fs.mkdirSync('out',{recursive:true});
zip.file('unrelated/data.bin',Buffer.alloc(100*1024**2),{compression:'STORE'});
await pipeline(zip.generateNodeStream({compression:'DEFLATE',streamFiles:true}),fs.createWriteStream(fixture));
assert(fs.statSync(fixture).size>100*1024**2);
const http=createServer((req,res)=>{
  if(req.url!=='/'){res.writeHead(204);res.end();return;}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
  fs.createReadStream(path.resolve('dist/VS-Mayhem.html')).pipe(res);
});
await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errors=[];
page.on('pageerror',e=>errors.push(e.message.slice(0,220)));
try{
  await page.goto('http://127.0.0.1:'+http.address().port+'/');
  await page.waitForSelector('nav');
  const click=name=>page.getByRole('button',{name,exact:true}).first().click({timeout:5000});
  await click('Load BF + GF');
  const input=page.locator('input[accept]').first();
  await page.evaluate(()=>{
    window.bytesSampled=0;
    const slice=File.prototype.slice;
    File.prototype.slice=function(...args){
      const bytes=slice.apply(this,args);
      if(this.name==='cast-test.zip')window.bytesSampled+=bytes.size;
      return bytes;
    };
  });
  await input.setInputFiles(fixture);
  await page.waitForSelector('.cast-check',{timeout:5500});
  await page.waitForFunction(()=>document.querySelector('.message')?.textContent.includes('Both characters'),null,{timeout:4500});
  console.log(await page.locator('.status-line').innerText());
  const sampled=await page.evaluate(()=>window.bytesSampled);
  console.log('Total archive size',fs.statSync(fixture).size,'bytes, read',sampled,'bytes');
  assert(sampled>0&&sampled<500000);
  await page.reload();
  await page.waitForSelector('nav');
  await click('BF + GF ✓');
  await page.addScriptTag({content:lib.outputFiles[0].text});
  const proof=await page.evaluate(async({verbose,maps})=>{
    const dict=await checks.localCast(),cast=await checks.castFrom(dict);
    const image=await checks.loadImage(URL.createObjectURL(dict['boyfriend.png']));
    const gf2=checks.animateAtlas(image,verbose,maps);
    const c=document.createElement('canvas').getContext('2d');
    const pixel=(model,name,frame=0,x=19,y=18)=>{
      c.clearRect(0,0,32,32);
      checks.actor(c,model,20,20,model.height,[name,frame,false]);
      return [...c.getImageData(x,y,1,1).data].join(',');
    };
    const control=pixel(cast.bf,'idle',0,16,16);
    let corrupt=false;
    try{checks.sparrow(image,'<TextureAtlas><SubTexture name="idle" width="80" height="17"/></TextureAtlas>','bf');}catch{corrupt=true;}
    return {stored:Object.keys(dict).sort(), idle:pixel(cast.bf,'idle'),control, left:pixel(cast.bf,'left'),
      down:pixel(cast.bf,'down'),up:pixel(cast.bf,'up'),right:pixel(cast.bf,'right'),miss:pixel(cast.bf,'leftmiss'),
      danceA:pixel(cast.gf,'idle',0),danceB:pixel(cast.gf,'idle',1),
      rotated:pixel(cast.gf,'panic',0,24,15),verbose:pixel(gf2,'idle'),corrupt};
  },{verbose,maps});
  console.log(proof);
  assert.deepEqual(proof.stored,['animation.json','boyfriend.png','boyfriend.xml','spritemap1.json','spritemap1.png']);
  const rgba=h=>[1,3,5].map(v=>parseInt(h.slice(v,v+2),16)).join(',')+',255';
  assert.deepEqual([proof.idle,proof.left,proof.down,proof.up,proof.right,proof.miss],colors.map(rgba));
  assert.equal(proof.control,'0,0,0,0');
  assert.equal(proof.danceA,rgba(colors[0]));assert.equal(proof.danceB,rgba(colors[1]));
  assert.equal(proof.verbose,rgba(colors[0]));assert.equal(proof.rotated,'102,51,34,255');assert(proof.corrupt);
  await click('Clear');await page.waitForTimeout(170);
  assert.equal(await page.evaluate(async()=>Object.keys(await checks.localCast()).length),0);
  const legacy='<TextureAtlas><SubTexture name="GF Dancing Beat0000" x="0" y="0" width="6" height="6"/></TextureAtlas>';
  await input.setInputFiles([{name:'GF_assets.png',mimeType:'image/png',buffer:png},{name:'GF_assets.xml',mimeType:'application/xml',buffer:Buffer.from(legacy)}]);
  await page.waitForSelector('.cast-check',{timeout:4000});
  assert((await page.locator('.status-line').innerText()).toLowerCase().includes('gf loaded'));
  await click('Close');
  await click('Credits');
  const download=page.waitForEvent('download',{timeout:30000});
  await click('Export art + charts');
  const out=await download;
  const pack=await JSZip.loadAsync(fs.readFileSync(await out.path()));
  const entries=Object.keys(pack.files);
  assert(!entries.some(n=>/boyfriend|gf_assets|spritemap1/i.test(n)));
  assert(entries.includes('images/characters/mayhem.png'));
  assert((await pack.file('images/characters/mayhem.xml').async('string')).includes('singDOWN_0002'));
  assert.equal((await pack.file('songs/hypocritical/Inst.mp3').async('nodebuffer')).compare(fs.readFileSync('public/audio/hypocritical.mp3')),0);
  console.log('Passed importer, rendering, local restore/clear and export tests.',entries.length,'entries.');
  assert.deepEqual(errors,[]);
} catch(e){
  console.error(e,errors);
  console.log((await page.locator('body').innerText()).slice(-460));
  process.exitCode=1;
}finally{http.close();await browser.close();}
