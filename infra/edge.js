var crypto = require('crypto');
function handler(event) {
  var req = event.request;
  var token = req.cookies.aflab;
  if (token && crypto.createHash('sha256').update(token.value).digest('hex') === 'LAB_HASH') {
    delete req.cookies.aflab;
    return req;
  }
  if (req.uri !== '/' || req.method !== 'GET') return {statusCode:403};
  return {
    statusCode:200,
    headers:{'content-type':{value:'text/html; charset=utf-8'},'cache-control':{value:'no-store'},'referrer-policy':{value:'no-referrer'}},
    body:'<meta name="viewport" content="width=device-width,initial-scale=1"><title>Afterframe private test</title><style>body{background:#101113;color:#f6f3ea;font:18px system-ui;margin:12vh auto;width:min(88%,420px)}button,input{box-sizing:border-box;display:block;padding:16px;width:100%;border:0;border-radius:10px;font-size:16px;margin:16px 0}button{background:#ffb561}</style><h1>Afterframe</h1><form><label>Private test code<input required type=password autocomplete=off pattern="[a-f0-9]{48}"></label><button>Open lab</button></form><script>function enter(v){document.cookie="aflab="+v+"; Secure; SameSite=Strict; Path=/; Max-Age=14400";location.reload()}document.querySelector("form").onsubmit=function(e){e.preventDefault();enter(document.querySelector("input").value)};if(/^#lab=[a-f0-9]{48}$/.test(location.hash)){var v=location.hash.slice(5);history.replaceState(null,"","/");enter(v)}</script>'
  };
}
