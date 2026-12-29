import {build} from 'esbuild';
import {readFileSync as read,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
const pkg=await build({
  stdin:{contents:`
    import {createRoot} from 'react-dom/client';
    import {MayhemApp} from './components/MayhemApp';
    createRoot(document.querySelector('#root')).render(<MayhemApp/>);
  `,resolveDir:process.cwd(),loader:'tsx'},
  bundle:true,minify:true,format:'iife',platform:'browser',target:'es2022',
  jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},write:false,legalComments:'inline'
});
const files={};
for(const file of [
  'audio/hypocritical.mp3','images/rooftop_phase1.jpg','images/rooftop_phase2.jpg','images/crown_emblem.png',
  ...readdirSync('public/cels').filter(s=>s.endsWith('.png')).map(s=>'cels/'+s)
]) files['/'+file]=read('public/'+file).toString('base64');
let css='';
let notices='zip.js\n'+read('node_modules/@zip.js/zip.js/LICENSE','utf8')+'\n';
for(const [slug,family,weight] of [['anton','Anton',400],['barlow-condensed','Barlow Condensed',700],['jetbrains-mono','JetBrains Mono',500]]){
  const base='node_modules/@fontsource/'+slug;
  const src=read(base+'/files/'+slug+'-latin-'+weight+'-normal.woff2').toString('base64');
  css+='@font-face{font-family:"'+family+'";font-weight:'+weight+';font-style:normal;src:url(data:font/woff2;base64,'+src+') format("woff2");font-display:swap;}\n';
  notices+=family+'\n'+read(base+'/LICENSE','utf-8')+'\n';
}
css+=read('app/globals.css','utf8');
const html=`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>VS. Mayhem — Hypocritical</title>
<style>${css}</style></head><body><div id="root"></div>
<script>
window.__mayhemFiles=Object.create(null);
(function blend(files){
  for(const [name,s] of Object.entries(files)){
    const segments=[];
    for(let n=0;n<s.length;n+=262144) {
      const b=atob(s.slice(n,n+262144)),bytes=new Uint8Array(b.length);
      for(let p=0;p<bytes.length;p++)bytes[p]=b.charCodeAt(p);
      segments.push(bytes);
    }
    const type=name.endsWith('.mp3')?'audio/mpeg':name.endsWith('.jpg')?'image/jpeg':'image/png';
    window.__mayhemFiles[name]=URL.createObjectURL(new Blob(segments,{type:type}));
    delete files[name];
  }
})(${JSON.stringify(files)});
const icon=document.createElement("link");
icon.rel="icon";icon.href=window.__mayhemFiles["/images/crown_emblem.png"];
document.head.append(icon);
</script>
<script>${pkg.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')}</script>
<!-- \n${notices.replaceAll('--','—')} -->\n</body></html>`;
mkdirSync('dist',{recursive:true});
writeFileSync('dist/VS-Mayhem.html',html);
console.log('Self-contained build:',(Buffer.byteLength(html)/1048576).toFixed(2),'MiB');
