// Run with node test.cjs and playwright-core on NODE_PATH.
const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');
const script = require('node:fs').readFileSync('YouTube-Plug.user.js','utf8');
const metadata = script.split('// ==/UserScript==')[0];
function field(name) {
  const matches = [...metadata.matchAll(new RegExp('^// @' + name + '\\s+(.+)$','gm'))];
  assert.equal(matches.length,1,'Expected one @' + name);
  return matches[0][1].trim();
}
assert.match(field('version'),/^\d+\.\d+\.\d+$/);
assert.equal(field('namespace'),'https://github.com/Marica7731/YouTube-Plug');
assert.equal(field('name'),'YouTube Plug · 表情原图、歌单与字幕');
const download = new URL(field('downloadURL'));
const update = new URL(field('updateURL'));
assert.equal(download.href,'https://raw.githubusercontent.com/Marica7731/YouTube-Plug/refs/heads/main/YouTube-Plug.user.js');
assert.equal(update.href,download.href);
const url = 'https://yt3.googleusercontent.com/SV9SB2jQdpR7PaDOusFKOwkQGU0CNmWqk4kifzg4O0FYKM0qBpe3BnBUjMdlSCO5johEz_qM';
const thumb = url + '=w48-h48-c-k-nd';
const badge = 'https://yt3.ggpht.com/BSKKKZhpacBkzHpt0DtqV5zqfyBjFalmHHhLSkb9Ul6ogOa5q02hKjBpkFPljzsZomsfXAUq';
const emoji = 'https://yt3.ggpht.com/O8fuWi7A5Bp-eIPvRkyYEi735STqr4WTC6wZaAyRDunPQvuiFinrAVne6mJUIfrh-QLVj6rsYjw';
const badgeThumb = badge + '=s64-k-nd';
const emojiThumb = emoji + '=w48-h48-c-k-nd';
const alternate = url.replace("googleusercontent.com","ggpht.com");
const assets = [url,alternate,thumb,badge,badgeThumb,emoji,emojiThumb];
const fixture = `<body>
<div role="dialog"><img width="48" height="48" src="${thumb}"></div>
<div id="avatar"><img width="48" height="48" src="${thumb}"></div>
<ytd-comment-thread-renderer><ytd-comment-view-model><div id="main">
<div id="content-text">０：１０ 8.32 / *Luna<br>0:50 07.3月9日 / レミオロメン<br>1:00 13.05410-(ん) / RADWIMPS<br>2:00 :emoji: / :hello:<br>3:23 MC / Talk<br>１２：４２ 〔10〕 JANE DOE / Artist<br>38:12~43:24 A/B / Hi</div>
</div></ytd-comment-view-model></ytd-comment-thread-renderer></body>`;
(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const p = await browser.newPage();
    await p.context().grantPermissions(['clipboard-read','clipboard-write'], {origin:'https://www.youtube.com'});
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'warning') console.warn(m.text()); });
    const images = new Map();
    if (process.env.LIVE) {
      const exec = require('node:util').promisify(require('node:child_process').execFile);
      await Promise.all(assets.map(async src => {
        try {
          const {stdout} = await exec('curl.exe',['--max-time','12','--retry','1','--retry-all-errors','-fsS',src],{encoding:'buffer'});
          images.set(src,stdout);
        } catch (error) {
          if (src !== url && src !== thumb) throw error;
          console.warn('Primary Ririsya CDN unavailable',src === url ? 'original' : 'thumbnail',error.code);
          if (src === thumb) {
            const {stdout} = await exec('curl.exe',['--max-time','12','-fsS',alternate+'=w48-h48-c-k-nd'],{encoding:'buffer'});
            images.set(thumb,stdout);
          }
        }
      }));
    }
    let stall = '';
    await p.route('**/*', async route => {
      const src = route.request().url().split('?case=')[0];
      if(assets.includes(src)) {
        if(stall && (src===url || (stall==='both' && src===alternate))) return;
        if(process.env.LIVE && !images.has(src)) return route.abort();
        const headers={'Access-Control-Allow-Origin':'https://www.youtube.com'};
        if(images.has(src)) return route.fulfill({headers,contentType:'image/png',body:images.get(src)});
        return route.fulfill({headers,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"/>'});
      }
      if(src.includes('/youtubei/v1/get_panel')) return route.fulfill({json:{segments:[
        {transcriptSegmentViewModel:{timestamp:'0:01',simpleText:'One'}},
        {transcriptSegmentRenderer:{startMs:65000,snippet:{runs:[{text:'Two'}]}}}
      ]}});
      if(route.request().isNavigationRequest()) return route.fulfill({contentType:'text/html; charset=utf-8',body:fixture});
      return route.abort();
    });
    await p.goto('https://www.youtube.com/@RirisyaMusic/membership',{waitUntil:'domcontentloaded'});
    await p.evaluate(() => {
      window.GM_setClipboard = text => window.result = text;
      window.GM_getValue = (_,v) => v;
      window.GM_addStyle = css => document.head.appendChild(document.createElement('style')).textContent = css;
      window.ytcfg = {data_:{INNERTUBE_CLIENT_VERSION:'test'}};
    });
    await p.evaluate(script);
    await p.evaluate(()=>{
      document.addEventListener('contextmenu',e=>{
        window.nativeMenus=(window.nativeMenus||0)+1;
        e.preventDefault();
      });
    });
    const img = p.locator('[role=dialog] > img');
    await img.hover();
    const card = p.locator('#yt-plug-preview');
    const expected = process.env.LIVE && !images.has(url) ? alternate : url;
    assert.equal(await card.locator('img').getAttribute('src'),expected);
    await card.locator('img').evaluate(x=>x.decode(),null,{timeout:22000});
    const width = await card.locator('img').evaluate(x=>x.naturalWidth);
    await img.evaluate(x=>x.decode());
    console.log('image width',await img.evaluate(x=>x.naturalWidth),width);
    if(images.size) assert.ok(width > 48);
    const buttons = card.locator('button');
    assert.deepEqual(await buttons.allTextContents(),['地址','图片']);
    await buttons.first().click();
    assert.equal(await p.evaluate(()=>window.result),expected);
    await buttons.last().click();
    await p.waitForFunction(()=>document.querySelector('#yt-plug-preview button:last-child')?.textContent === '已复制');
    const readPng = () => p.evaluate(async () => {
      const [item] = await navigator.clipboard.read();
      const image = await createImageBitmap(await item.getType('image/png'));
      return [image.width,image.height];
    });
    const pasted = await readPng();
    console.log('Clipboard PNG',pasted);
    assert.deepEqual(pasted,images.size ? [500,500] : [48,48]);
    const point=await img.boundingBox();
    await p.mouse.move(point.x+20,point.y+point.height+3);
    await p.waitForTimeout(900);
    assert.equal(await card.count(),1);
    await p.evaluate(()=>navigator.clipboard.writeText('before preview click'));
    await card.locator('img').click({button:'right'});
    await p.waitForFunction(()=>document.querySelector('#yt-plug-preview button:last-child')?.textContent === '已复制');
    assert.deepEqual(await readPng(),pasted);
    assert.equal(await p.evaluate(()=>window.nativeMenus),undefined);
    await card.locator('img').click({button:'right',modifiers:['Shift']});
    assert.equal(await p.evaluate(()=>window.nativeMenus),1);
    await p.keyboard.press('Escape');
    await p.locator('#avatar img').hover();
    await p.locator('#avatar img').click({button:'right'});
    assert.equal(await p.evaluate(()=>window.nativeMenus),2);
    await p.waitForTimeout(300);
    assert.equal(await card.count(),0);
    stall='first';
    await img.evaluate((x,v)=>x.src=v,thumb+'?case=slow');
    await img.evaluate(x=>x.decode());
    await p.evaluate(()=>navigator.clipboard.writeText('before direct click'));
    await img.click({button:'right'});
    await card.waitFor();
    assert.equal(await buttons.last().isDisabled(),true);
    assert.equal(await card.locator('img').getAttribute('src'),alternate+'?case=slow');
    assert.equal(await p.locator('[role=dialog] #yt-plug-preview').count(),1);
    await p.waitForFunction(()=>document.querySelector('#yt-plug-preview button:last-child')?.textContent === '已复制');
    assert.equal(await p.evaluate(()=>window.nativeMenus),2);
    assert.deepEqual(await readPng(),pasted);
    console.log('PASS slow right click, preview gap, Shift bypass and avatar');
    await p.keyboard.press('Escape');
    stall='both';
    await img.evaluate((x,v)=>x.src=v,thumb+'?case=both');
    await img.evaluate(x=>x.decode());
    await p.locator('#avatar img').hover();
    await img.hover();
    await card.getByText(/原图加载失败/).waitFor({timeout:11000});
    assert.equal(await buttons.last().isDisabled(),true);
    await p.keyboard.press('Escape');
    stall='';
    await img.evaluate((x,v)=>x.src=v,thumb);
    await img.evaluate(x=>x.decode());
    await p.locator('#avatar img').hover();
    await img.hover();
    await card.locator('img').waitFor();
    await p.evaluate(()=>{
      Object.defineProperty(navigator.clipboard,'write',{configurable:true,value:()=>new Promise(()=>{})});
    });
    await buttons.last().click();
    await card.getByText('复制失败').waitFor({timeout:5500});
    assert.equal(await buttons.last().isEnabled(),true);
    await p.evaluate(()=>{delete navigator.clipboard.write});
    await p.keyboard.press('Escape');
    console.log('PASS alternate host, both hosts stalled, clipboard timeout and recovery');
    await p.evaluate(({badgeThumb,emojiThumb})=>{
      history.pushState({},'','/@Leona_Shishigami');
      const dialog = document.createElement('dialog');
      dialog.innerHTML = `<ytd-sponsorships-perk-renderer><div id="images-line">
        <yt-img-shadow><img width="32" height="32" src="${badgeThumb}"></yt-img-shadow>
        <yt-img-shadow><img width="32" height="32" src="${emojiThumb}"></yt-img-shadow>
        </div></ytd-sponsorships-perk-renderer>`;
      document.body.append(dialog);
      dialog.showModal();
    },{badgeThumb,emojiThumb});
    for(const [i,src] of [badge,emoji].entries()){
      const icon=p.locator('#images-line img').nth(i);
      await icon.hover();
      await card.locator('img').evaluate(x=>x.decode());
      if (!i) {
        await p.locator('#images-line img').nth(1).hover();
        await card.locator('img').hover();
        await p.waitForTimeout(350);
      }
      assert.equal(await card.locator('img').getAttribute('src'),src);
      const size=await card.locator('img').evaluate(x=>[x.naturalWidth,x.naturalHeight]);
      await buttons.first().click();
      assert.equal(await p.evaluate(()=>window.result),src);
      await buttons.last().click();
      await p.waitForFunction(()=>document.querySelector('#yt-plug-preview button:last-child')?.textContent === '已复制');
      const dims=await p.evaluate(async()=>{
        const [item]=await navigator.clipboard.read();
        const bitmap=await createImageBitmap(await item.getType('image/png'));
        return [bitmap.width,bitmap.height];
      });
      assert.deepEqual(dims,size);
      console.log(i ? 'Leona emoji' : 'Leona badge',await icon.evaluate(x=>x.naturalWidth),'-> PNG',dims);
      await p.mouse.move(1,1);
      await card.waitFor({state:'detached'});
    }
    await p.evaluate(({badgeThumb,emojiThumb})=>{
      document.querySelector('dialog').remove();
      document.body.insertAdjacentHTML('afterbegin',`<div id="extra">
        <yt-live-chat-author-badge-renderer><img src="${badgeThumb}"></yt-live-chat-author-badge-renderer>
        <ytd-sponsor-comment-badge-renderer><img src="${badgeThumb}"></ytd-sponsor-comment-badge-renderer>
        <button class="emoji-picker"><span style="pointer-events:none"><img src="${emojiThumb}"></span></button>
        </div>`);
    },{badgeThumb,emojiThumb});
    for(const [i,src] of [badge,badge,emoji].entries()){
      await p.locator('#extra > *').nth(i).hover();
      assert.equal(await card.locator('img').getAttribute('src'),src);
      await p.keyboard.press('Escape');
    }
    await p.evaluate(()=>{history.pushState({},'','/watch?v=abcdefghijk');document.dispatchEvent(new Event('yt-navigate-finish'))});
    const songs=p.locator('.yt-comment-local-result-panel textarea').first();
    const out=await songs.inputValue();
    console.log(out);
    for(const title of ['8.32','3月9日','05410-(ん)','JANE DOE','A/B']) assert.ok(out.includes(title));
    assert.doesNotMatch(out,/07\.3|13\.05|〔10〕|emoji|MC/);
    assert.equal(out.split('\n').length,5);
    assert.match(await p.locator('.yt-comment-local-result-panel').innerText(),/38:12/);
    const copy=p.locator('.yt-comment-copy-btn');
    await copy.click({force:true});
    assert.match(await p.evaluate(()=>window.result),/\n0:50/);
    await copy.click({force:true,modifiers:['Shift']});
    assert.match(await p.evaluate(()=>window.result),/content-text/);
    await p.locator('.yt-comment-ai-btn').click({force:true});
    await p.locator('#yt-comment-ai-modal').waitFor();
    await p.evaluate(()=>document.querySelector('#yt-comment-ai-modal').style.display='none');
    await p.evaluate(()=>document.querySelector('#content-text').textContent='1曲目 38:12~43:24「ガーネット／奥華子」');
    await p.waitForFunction(()=>document.querySelector('.yt-comment-local-result-panel textarea')?.value.includes('ガーネット - 奥華子'));
    assert.match(await p.locator('.yt-comment-local-result-panel').innerText(),/38:12/);
    await p.locator('.yt-tf-show').click();
    await p.waitForFunction(()=>document.querySelector('#yt-transcript-fast-panel textarea')?.value.includes('Two'));
    assert.equal(await p.locator('#yt-transcript-fast-panel textarea').inputValue(),'0:01 One\n1:05 Two');
    await p.locator('.yt-tf-copy-gpt').click();
    await p.waitForFunction(()=>window.result.includes('1:05 Two'));
    await p.evaluate(()=>{document.querySelector('#content-text').textContent='changed';history.pushState({},'','/@test');document.dispatchEvent(new Event('yt-navigate-finish'))});
    await p.locator('#yt-transcript-fast-root').waitFor({state:'detached'});
    assert.equal(await p.locator('.yt-comment-local-result-panel').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS preview, clipboard, timeline, AI dialog, transcript, SPA');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
