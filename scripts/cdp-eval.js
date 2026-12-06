// Runs one expression in the app's page (not the bubble's screen page) through DevTools and prints the answer.
// Usage: node scripts/cdp-eval.js "<expression>"
async function main() {
  const list = await (await fetch('http://127.0.0.1:9222/json')).json();
  const page = list.find(p => p.type === 'page' && !/screen\.html/.test(p.url)) || list[0];
  if (!page) throw new Error('no page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  const out = await new Promise(res => {
    const t = setTimeout(() => res('timeout'), 20000);
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id === 1) { clearTimeout(t); res(d.result && d.result.result ? d.result.result.value : d); } };
    ws.send(JSON.stringify({id: 1, method: 'Runtime.evaluate', params: {expression: process.argv[2], awaitPromise: true, returnByValue: true}}));
  });
  console.log('CDP-EVAL', JSON.stringify(out));
  ws.close();
}
main().catch(e => console.log('CDP-EVAL FAIL', e.message)).finally(() => process.exit(0));
