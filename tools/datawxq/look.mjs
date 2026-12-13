// One gentle look at DataWXQ: loads a few pages once each and records what they show and which data requests they make.
// Used to learn the site before writing the weekly reader. Output: look-out/ (text, request list, sample JSON).
import { chromium } from 'playwright';
import fs from 'fs';
const OUT = 'look-out'; fs.mkdirSync(OUT, { recursive: true });
const pages = (process.argv[2] || '/developers,/lineups').split(',');
const browser = await chromium.launch();
const ctx = await browser.newContext({ locale: 'zh-CN', viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const reqs = [];
page.on('response', async r => {
  const q = r.request(), t = q.resourceType();
  if (t !== 'xhr' && t !== 'fetch') return;
  const ct = r.headers()['content-type'] || '';
  let body = '';
  try { if (/json|text/.test(ct)) body = (await r.text()).slice(0, 4000); } catch (e) {}
  reqs.push({ page: page.url(), method: q.method(), url: q.url(), status: r.status(), ct, len: body.length, body });
});
for (const [i, p] of pages.entries()) {
  try {
    await page.goto('https://www.datawxq.com' + p, { waitUntil: 'networkidle', timeout: 60000 });
  } catch (e) { console.log('goto', p, e.message); }
  await page.waitForTimeout(6000);
  const text = await page.evaluate(() => document.body.innerText);
  fs.writeFileSync(`${OUT}/${i}-text.txt`, text.slice(0, 60000));
  const html = await page.evaluate(() => document.body.innerHTML);
  fs.writeFileSync(`${OUT}/${i}-body.html`, html.slice(0, 400000));
  await page.screenshot({ path: `${OUT}/${i}.png`, fullPage: false });
  console.log('page', p, 'text', text.length, 'html', html.length);
  console.log('===TEXT ' + p + '===\n' + text.slice(0, 6000) + '\n===END TEXT===');
  await page.waitForTimeout(8000);
}
fs.writeFileSync(`${OUT}/requests.json`, JSON.stringify(reqs, null, 1));
console.log('requests', reqs.length);
for (const r of reqs) if (!/google-analytics/.test(r.url)) console.log('===REQ', r.status, r.method, r.url, r.ct, '\n' + r.body + '\n===END REQ===');
await browser.close();
