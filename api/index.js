const { timingSafeEqual } = require('node:crypto');
const { render, esc } = require('../lib');

const QUERY = `{ issues(first: 250, filter: { state: { type: { nin: ["completed", "canceled", "duplicate"] } } }) {
  nodes { identifier title url dueDate priority updatedAt
    state { name type } project { name } team { name } labels { nodes { name } } } } }`;

function authorized(header, password) {
  const [scheme, encoded] = (header || '').split(' ');
  if (scheme !== 'Basic' || !encoded) return false;
  const given = Buffer.from(Buffer.from(encoded, 'base64').toString().split(':').slice(1).join(':'));
  const want = Buffer.from(password);
  return given.length === want.length && timingSafeEqual(given, want);
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const { PAGE_PASSWORD, LINEAR_API_KEY } = process.env;
  if (!PAGE_PASSWORD || !LINEAR_API_KEY) {
    res.statusCode = 500;
    return res.end('Set PAGE_PASSWORD and LINEAR_API_KEY in Vercel.'); // fail closed
  }
  if (!authorized(req.headers.authorization, PAGE_PASSWORD)) {
    res.statusCode = 401;
    res.setHeader('WWW-Authenticate', 'Basic realm="Today"');
    return res.end('Password required.');
  }

  const r = await fetch('https://api.linear.app/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: LINEAR_API_KEY },
    body: JSON.stringify({ query: QUERY }),
  });
  const json = await r.json().catch(() => ({}));
  if (!r.ok || json.errors) {
    res.statusCode = 502;
    return res.end(`Linear error: ${esc(JSON.stringify(json.errors || r.status))}`);
  }

  const url = new URL(req.url, 'http://x');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(render(json.data.issues.nodes, {
    view: url.searchParams.get('view') === 'projects' ? 'projects' : 'today',
    sort: url.searchParams.get('sort') || 'due',
  }));
};
