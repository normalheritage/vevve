import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {createServer} from 'node:http';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const errors=[];
const page=await browser.newPage({viewport:{width:1280,height:720}});
const arg=process.argv[2];
const http=createServer((req,res)=>{
  if(req.url!=='/'){res.writeHead(204);res.end();return;}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
  fs.createReadStream(resolve('dist/VS-Mayhem.html')).pipe(res);
});
await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve));
const base=process.env.MAYHEM_URL||'http://127.0.0.1:'+http.address().port+'/';
page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log('console',m.type(),m.location().url?.slice(0,120),m.text().slice(0,250));});
page.on('pageerror',e=>{console.log(e.stack?.slice(0,650));errors.push(e.message.slice(0,200));});
await page.addInitScript(()=>{
  const oldAudio=window.Audio;
  window.Audio=class extends oldAudio{constructor(...a){super(...a);window.recording=this;}};
});
const wait=ms=>page.waitForTimeout(ms);
const snap=async name=>{await page.screenshot({path:'out/'+name+'.jpg',quality:91});};
const click=async name=>{await page.getByRole('button',{name,exact:true}).first().click({timeout:4000});};
const press=key=>page.keyboard.press(key);
const seek=async ms=>{await page.evaluate(t=>window.recording.currentTime=t/1000,ms);await wait(145);};
const clock=()=>page.evaluate(()=>[recording.currentTime,recording.duration,recording.paused,recording.ended]);
const ready=async()=>{await page.waitForSelector('nav',{timeout:13500});await page.evaluate(()=>document.fonts.ready);await wait(295);};
fs.mkdirSync('out',{recursive:true});
try{
  await page.goto(base);
  await ready();
  if(arg==='input'||arg==='hardest'){
    if(arg==='hardest'){
      await press('ArrowLeft');await wait(860);await snap('hardest');
      await page.waitForSelector('.level2');
    }
    await click('Play');await click('Continue');await page.waitForSelector('.stage');
    const chart=JSON.parse(fs.readFileSync('dist/native/VS-Mayhem/data/songs/hypocritical/hypocritical-chart.json')).notes[arg==='hardest'?'hard':'easy'];
    const commands=chart.filter(n=>n.d<4&&!n.k).flatMap(n=>[[n.t,n.d,true],[n.t+(n.l||34),n.d,false]]).sort((a,b)=>a[0]-b[0]);
    await page.evaluate(events=>{
      const codes=['KeyA','KeyS','KeyW','KeyD'];
      window.hitsTested=0;window.maxDelay=0;
      const timer=setInterval(()=>{
        const ms=window.recording.currentTime*1000;
        while(events.length>0&&events[0][0]<=ms) {
          const [at,lane,down]=events.shift();
          if(down){window.hitsTested++;window.maxDelay=Math.max(window.maxDelay,ms-at);}
          window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:codes[lane],bubbles:true}));
        }
        if(!events.length)clearInterval(timer);
      },4);
    },commands);
    for(let i=0;i<26;i++){
      await wait(10000);
      const [t,len,paused]=await clock();
      console.log(t,'of',len,await page.evaluate(()=>[window.hitsTested,window.maxDelay]));
      if(i===2||i===15||i===18)await snap('performed-'+i);
      if(paused)break;
    }
    await snap('completed-'+arg);console.log(await page.locator('.results').innerText({timeout:3500}));
    assert.equal(await page.locator('.results h2').textContent(),'Clear!');
    assert((await clock())[0]>235);
    assert.equal(await page.evaluate(()=>window.hitsTested),commands.length/2);
    console.log('Keyboard run complete.');
  }else if(arg==='full'){
    await click('Cutscenes');await page.locator('.film-grid button').nth(5).click();await click('Continue');
    await page.waitForSelector('.stage');
    console.log('started',await clock());
    for(let max=0;max<=29;max++){
      await wait(10000);
      const [t,l,stopped,ended]=await clock();
      console.log(t,'/',l,'stopped?',stopped,'end?',ended);
      if(stopped && t>235)break;
      assert(!stopped);
    }
    assert((await clock())[0]>235);
    await page.waitForSelector('.film-grid',{timeout:3000});
    console.log('End to end playback passed.');
  }else{
    await snap('title');console.log('loaded',await clock());
    await press('ArrowLeft');await wait(760);await snap('hardest');
    await press('ArrowRight');
    await click('Options');await snap('options');await click('Done');
    await click('Load BF + GF');await snap('cast');await click('Close');
    await click('Cutscenes');await snap('cinema');
    await press('ArrowRight');await press('Enter');await page.waitForSelector('.dialog-warning');
    await snap('warning');await press('Enter');await page.waitForSelector('.stage');
    await wait(290);console.log('film',await clock());
    await seek(152800);await snap('eyes');
    await press('Escape');await wait(240);await click('Close');
    await click('Play');await wait(258);console.log('playing',await clock());await snap('start');
    await seek(4100);await snap('in-game');await press('Space');await wait(100);await snap('pause');
    console.log('pause',await clock());await click('Resume');await wait(280);
    console.log('resume',await clock());await seek(63000);await wait(2150);await snap('fail');
    await click('Retry');await wait(210);assert((await clock())[0]<2);
    await press('Escape');await click('Main menu');await ready();
    console.log('back to menu');
  }
  assert.equal(errors.length,0);
} catch(e){
  console.error(e);
  console.log((await page.locator('body').innerText()).slice(0,480));
  await snap('failure-'+arg);process.exitCode=1;
}finally{http.close();await browser.close();}
