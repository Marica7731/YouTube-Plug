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
const assets = [url,thumb,badge,badgeThumb,emoji,emojiThumb];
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
        const {stdout} = await exec('curl.exe',['--max-time','16','--retry','1','--retry-all-errors','-fsS',src],{encoding:'buffer'});
        images.set(src,stdout);
      }));
    }
    await p.route('**/*', async route => {
      const src = route.request().url();
      if(src.startsWith('https://www.youtube.com/fixture-original?')) {
        return route.fulfill({contentType:'image/png',body:images.get(new URL(src).searchParams.get('url'))});
      }
      if(assets.includes(src)) {
        if(images.has(src)) return route.fulfill({contentType:'image/png',body:images.get(src)});
        return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"/>'});
      }
      if(src.includes('/youtubei/v1/get_panel')) return route.fulfill({json:{segments:[
        {transcriptSegmentViewModel:{timestamp:'0:01',simpleText:'One'}},
        {transcriptSegmentRenderer:{startMs:65000,snippet:{runs:[{text:'Two'}]}}}
      ]}});
      if(route.request().isNavigationRequest()) return route.fulfill({contentType:'text/html; charset=utf-8',body:fixture});
      return route.abort();
    });
    await p.goto('https://www.youtube.com/@RirisyaMusic/membership',{waitUntil:'domcontentloaded'});
    await p.evaluate(live => {
      window.GM_setClipboard = text => window.result = text;
      window.GM_xmlhttpRequest = async opts => {
        window.requested = opts.url;
        if (!live) {
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 48;
          canvas.toBlob(response=>opts.onload({status:200,response}), 'image/webp');
          return;
        }
        const response = await fetch('/fixture-original?url='+encodeURIComponent(opts.url));
        opts.onload({status:response.status,response:await response.blob()});
      };
      window.GM_getValue = (_,v) => v;
      window.GM_addStyle = css => document.head.appendChild(document.createElement('style')).textContent = css;
      window.ytcfg = {data_:{INNERTUBE_CLIENT_VERSION:'test'}};
    }, !!images.size);
    await p.evaluate(script);
    const img = p.locator('[role=dialog] img');
    await img.hover();
    const card = p.locator('#yt-plug-preview');
    assert.equal(await card.locator('img').getAttribute('src'),url);
    await card.locator('img').evaluate(x=>x.decode(),null,{timeout:22000});
    const width = await card.locator('img').evaluate(x=>x.naturalWidth);
    await img.evaluate(x=>x.decode());
    console.log('image width',await img.evaluate(x=>x.naturalWidth),width);
    if(images.size) assert.ok(width > 48);
    const buttons = card.locator('button');
    assert.deepEqual(await buttons.allTextContents(),['地址','图片']);
    await buttons.first().click();
    assert.equal(await p.evaluate(()=>window.result),url);
    assert.equal(await p.evaluate(()=>window.requested), undefined);
    await buttons.last().click();
    await p.waitForFunction(()=>document.querySelector('#yt-plug-preview button:last-child')?.textContent === '已复制');
    assert.equal(await p.evaluate(()=>window.requested),url);
    const pasted = await p.evaluate(async () => {
      const [item] = await navigator.clipboard.read();
      const image = await createImageBitmap(await item.getType('image/png'));
      return [image.width,image.height];
    });
    console.log('Clipboard PNG',pasted);
    assert.deepEqual(pasted,images.size ? [500,500] : [48,48]);
    await p.keyboard.press('Escape');
    await p.locator('#avatar img').hover();
    await p.waitForTimeout(300);
    assert.equal(await card.count(),0);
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
      assert.equal(await card.locator('img').getAttribute('src'),src);
      const size=await card.locator('img').evaluate(x=>[x.naturalWidth,x.naturalHeight]);
      await buttons.first().click();
      assert.equal(await p.evaluate(()=>window.result),src);
      await buttons.last().click();
      await p.waitForFunction(()=>document.querySelector('#yt-plug-preview button:last-child')?.textContent === '已复制');
      assert.equal(await p.evaluate(()=>window.requested),src);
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
