(async()=>{
 const list=document.querySelector('[id$="-thread-list-Thread"]');
 const single=typeof singleMessage==='undefined'?null:singleMessage;
 const sc=list?.querySelector('.c-scrollbar__hider'), rows=new Map();
 const target=single && document.querySelector(`[data-item-key="${single.ts}"]`);
 if(single ? !target || target.querySelector('.c-message__reply_count') : !sc)return null;
 const clean=s=>s.replace(/\u00a0/g,' ').trim();
 function md(n){if(n.nodeType===3)return n.textContent;if(n.nodeType!==1)return '';const t=n.tagName;if(n.dataset.stringifyType==='paragraph-break')return '\n\n';if(t==='BR'||n.classList.contains('c-mrkdwn__br'))return '\n';if(t==='IMG')return n.alt||'';if(t==='SVG')return '';let s=[...n.childNodes].map(md).join('');if(t==='A'&&n.href&&clean(s))return `[${clean(s).replace(/([\[\]])/g,'\\$1')}](<${n.href}>)`;if(t==='STRONG'||t==='B')return `**${s}**`;if(t==='EM'||t==='I')return `*${s}*`;if(t==='CODE')return '`'+s+'`';if(t==='PRE')return '\n```\n'+n.innerText+'\n```\n';if(t==='LI')return '- '+clean(s)+'\n';if(t==='BLOCKQUOTE')return '\n'+clean(s).split('\n').map(l=>'> '+l).join('\n')+'\n';return ['DIV','P','UL','OL'].includes(t)?s+'\n':s;}
 for(let y=0,i=0;i<400;i++,y+=Math.max(100,sc.clientHeight/2)){
  if(!single){sc.scrollTop=y; await new Promise(r=>setTimeout(r,100));}
  for(const e of single?[target]:list.querySelectorAll('[data-item-key]')){
   const ts=e.dataset.itemKey;if(!/^\d+\.\d+$/.test(ts)||rows.has(ts))continue;
   const q=s=>e.querySelector(s);const stamp=q('a.c-timestamp');
   const bodies=[...e.querySelectorAll('[data-qa="message-text"], [data-qa="message_attachment_default"], .c-files_container')].filter(n=>!n.parentElement.closest('[data-qa="message-text"], [data-qa="message_attachment_default"], .c-files_container'));
   rows.set(ts,{ts,author:clean(q('[data-qa="message_sender_name"]')?.innerText||q('[data-qa="message_sender"]')?.innerText||''),time:stamp?.getAttribute('aria-label'),body:bodies.map(n=>clean(md(n))||clean(n.innerText)).filter(Boolean).join('\n\n'),links:[...new Set(bodies.flatMap(n=>[...n.querySelectorAll('a[href]')].map(a=>a.href)))]});
  }
  if(single||sc.scrollTop+sc.clientHeight>=sc.scrollHeight-2)break;
 }
 return {id:single?`${single.channel}-${single.ts}-thread-list-Thread`:list.id,label:single?'0 replies':list.querySelector('[role="list"]').getAttribute('aria-label'),rows:[...rows.values()].sort((a,b)=>a.ts.localeCompare(b.ts))};
})()
