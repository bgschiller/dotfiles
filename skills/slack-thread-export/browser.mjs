import { readFile } from 'node:fs/promises';

const base = 'http://127.0.0.1:9222';
const [command, arg, extra] = process.argv.slice(2);
async function http(path, method = 'GET') {
  const res = await fetch(base + path, { method, signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw Error(`Chrome ${path.split('?')[0]}: HTTP ${res.status}`);
  return res.json();
}
function slack(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.slack.com') ||
      !/^\/(archives\/[A-Z0-9]+\/p\d+|client\/[A-Z0-9]+\/[A-Z0-9]+(?:\/\d+\.\d+)?)\/?$/.test(url.pathname)) {
    throw Error('Expected a Slack message permalink or Slack client conversation URL');
  }
  url.searchParams.set('skip_today', '1');
  return url.href;
}
async function evaluate(tab, expression) {
  return await new Promise((resolve, reject) => {
    const ws = new WebSocket(tab.webSocketDebuggerUrl);
    const timer = setTimeout(() => { ws.close(); reject(Error('Browser evaluation timed out')); }, 60000);
    function finish(fn, value) { clearTimeout(timer); ws.close(); fn(value); }
    ws.addEventListener('open', () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })));
    ws.addEventListener('error', () => finish(reject, Error('Chrome debugger connection failed')));
    ws.addEventListener('message', e => {
      const m = JSON.parse(e.data);
      if (m.id !== 1) return;
      const error = m.error?.message ?? m.result?.exceptionDetails?.exception?.description;
      if (error) finish(reject, Error(error));
      else finish(resolve, m.result?.result?.value ?? null);
    });
  });
}
const status = `({url: location.href, title: document.title, thread: document.querySelector('[id$="-thread-list-Thread"]')?.id, links: [...document.querySelectorAll('a[href]')].filter(a=>/open this link in your browser/i.test(a.innerText)).map(a=>a.href),
  candidates: [...document.querySelectorAll('[data-item-key] .c-message__reply_count')].map(b=>[b.closest('[data-item-key]').dataset.itemKey,b.innerText])})`;
try {
  let result;
  if (command === 'open') {
    const { id, url } = await http('/json/new?' + encodeURIComponent(slack(arg)), 'PUT');
    result = { id, url };
  } else {
    const tab = (await http('/json/list')).find(t => t.type === 'page' && t.id === arg);
    if (!tab || !new URL(tab.url).hostname.endsWith('.slack.com')) throw Error('Expected a Slack browser tab ID');
    if (command === 'status') result = await evaluate(tab, status);
    else if (command === 'click') {
      if (!/^\d+\.\d+$/.test(extra)) throw Error('Expected a dotted Slack message timestamp');
      result = await evaluate(tab, `(()=>{const b=document.querySelector('[data-item-key="${extra}"] .c-message__reply_count');if(!b)return false;b.click();return true})()`);
    } else if (command === 'capture' || command === 'single') {
      const script = await readFile(new URL('./capture.js', import.meta.url), 'utf8');
      if (command === 'capture') result = await evaluate(tab, script);
      else {
        const [channel, ts] = (extra ?? '').split(':');
        if (!/^[A-Z0-9]+$/.test(channel) || !/^\d+\.\d+$/.test(ts)) throw Error('Expected CHANNEL:TIMESTAMP');
        result = await evaluate(tab, `(()=>{const singleMessage=${JSON.stringify({ channel, ts })};return ${script}})()`);
      }
    } else throw Error('Usage: browser.mjs open URL | status TAB | click TAB TIMESTAMP | capture TAB | single TAB CHANNEL:TIMESTAMP');
  }
  console.log(JSON.stringify(result));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
