import { readFileSync, writeFileSync, readdirSync, mkdirSync, unlinkSync, existsSync } from 'fs';
import { join, basename } from 'path';
import matter from 'gray-matter';
import { marked } from 'marked';

const SRC = './notes-src';
const OUT = './rhizome';
const TAGS_OUT = './rhizome/tags';

mkdirSync(OUT, { recursive: true });
mkdirSync(TAGS_OUT, { recursive: true });

[OUT, TAGS_OUT].forEach((dir) => {
  if (!existsSync(dir)) return;
  readdirSync(dir)
    .filter((f) => f.endsWith('.html'))
    .forEach((f) => unlinkSync(join(dir, f)));
});

const SPROUT = '  \\ | /\n   \\|/\n ___|___';

const NAV = [
  ['index.html', 'welcome'],
  ['weblog.html', 'weblog'],
  ['projects.html', 'projects'],
  ['rhizome/index.html', 'rhizome'],
  ['clutter.html', 'clutter'],
  ['webroll.html', 'webroll'],
];

function slug(str) {
  return str.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '');
}

function esc(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function box(title, body, open = true) {
  return `<details class="box"${open ? ' open' : ''}>
  <summary class="bar"><span class="t">${title}</span><span class="fill"></span></summary>
  <div class="body">
${body}
  </div>
</details>`;
}

function navBox(r) {
  const items = NAV.map(([href, label]) => {
    const cur = label === 'rhizome' ? ' aria-current="page"' : '';
    return `        <li><a href="${r}${href}"${cur}>${label}</a></li>`;
  }).join('\n');
  return box('km.garden', `    <pre class="sprout" aria-hidden="true">${SPROUT}</pre>
    <p class="note">notes / index / slow web</p>
    <nav aria-label="sections">
      <ul class="nav">
${items}
      </ul>
    </nav>
    <p class="note">welcome to my digital garden. take a look around.</p>
    <p class="note reset"><a href="#close" data-note>+ note</a>  <a href="#close" data-scatter>scatter</a>  <a href="#close" data-reset>tidy</a></p>
    <p class="note reset">drag anything. click a bar to fold.</p>
    <p class="note">km. / html, css, one small script</p>`);
}

function shell(title, r, main, side) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | km.garden</title>
<link rel="icon" type="image/png" sizes="32x32" href="${r}assets/img/potato-sprout.png">
<link rel="stylesheet" href="${r}styles.css">
<script src="${r}garden.js" defer></script>
</head>
<body>
<a class="skip" href="#main">skip to content</a>
<div class="desk">

<div class="col">
${navBox(r)}
</div>

<main class="col" id="main">
${main}
</main>

<aside class="col" aria-label="context">
${side}
</aside>

</div>
</body>
</html>
`;
}

const files = readdirSync(SRC).filter((f) => f.endsWith('.md'));

const notes = files.map((f) => {
  const raw = readFileSync(join(SRC, f), 'utf8');
  const { data, content } = matter(raw);
  return {
    id: data.id || slug(basename(f, '.md')),
    title: data.title || basename(f, '.md'),
    tags: data.tags || [],
    links: data.links || [],
    body: content,
  };
});

const byId = Object.fromEntries(notes.map((n) => [n.id, n]));

const backlinks = {};
notes.forEach((n) => {
  n.links.forEach((target) => {
    if (!backlinks[target]) backlinks[target] = [];
    backlinks[target].push(n);
  });
});

const tagMap = {};
notes.forEach((n) => {
  n.tags.forEach((t) => {
    if (!tagMap[t]) tagMap[t] = [];
    tagMap[t].push(n);
  });
});

const allTags = Object.keys(tagMap).sort();
const byTitle = (a, b) => a.title.localeCompare(b.title);

function tagCloud(prefix) {
  return `<div class="tags">
${allTags.map((t) => `  <a class="tag" href="${prefix}tags/${t}.html">${t}<span class="n">${tagMap[t].length}</span></a>`).join('\n')}
</div>`;
}

function noteList(list, prefix) {
  return `<ul>
${list.map((n) => `  <li><a href="${prefix}${n.id}.html">${esc(n.title)}</a></li>`).join('\n')}
</ul>`;
}

function side(prefix) {
  return [
    box('tags', tagCloud(prefix), true),
    box('about rhizome', '<p>a zettelkasten. small, atomic notes linked by concept, not chronology. it spreads adventitiously and every which way.</p>', false),
  ].join('\n\n');
}

notes.forEach((n) => {
  const linkedBody = n.body.replace(/\[\[([^\]]+)\]\]/g, (_, id) => {
    const target = byId[id];
    if (target) return `<a href="${target.id}.html">${esc(target.title)}</a>`;
    return `<span class="broken-link">${id}</span>`;
  });

  const outbound = n.links.map((id) => byId[id]).filter(Boolean);
  const bl = (backlinks[n.id] || []).slice().sort(byTitle);

  const tagLine = n.tags.length
    ? `<div class="tags">\n${n.tags.map((t) => `  <a class="tag" href="tags/${t}.html">${t}</a>`).join('\n')}\n</div>\n`
    : '';

  const main = box(esc(n.title), `${tagLine}${marked(linkedBody)}`, true);

  const sideBoxes = [
    box('links to', outbound.length ? noteList(outbound.slice().sort(byTitle), '') : '<p class="note">none</p>', true),
    box('linked from', bl.length ? noteList(bl, '') : '<p class="note">none</p>', true),
    side(''),
  ].join('\n\n');

  writeFileSync(join(OUT, `${n.id}.html`), shell(n.title, '../', main, sideBoxes));
  console.log(`ok ${n.id}.html`);
});

allTags.forEach((t) => {
  const tagged = tagMap[t].slice().sort(byTitle);
  const main = box(esc(t), `<p class="note">${tagged.length} note${tagged.length === 1 ? '' : 's'}</p>\n${noteList(tagged, '../')}`, true);
  writeFileSync(join(TAGS_OUT, `${t}.html`), shell(t, '../../', main, side('../')));
  console.log(`ok tags/${t}.html`);
});

const tagsIndex = box('tags', `<p class="note">${allTags.length} tags</p>\n${tagCloud('../')}`.replace(/href="\.\.\/tags\//g, 'href="'), true);
writeFileSync(join(TAGS_OUT, 'index.html'), shell('tags', '../../', tagsIndex, side('../')));
console.log('ok tags/index.html');

const sorted = notes.slice().sort(byTitle);
const indexMain = [
  box('rhizome', `<p>${notes.length} notes, ${allTags.length} tags. small notes linked by concept, not date. start anywhere.</p>`, true),
  box('all notes', `<div class="files">\n${sorted.map((n) => `  <a class="file" href="${n.id}.html"><span class="nm">${esc(n.title)}</span></a>`).join('\n')}\n</div>`, true),
  ...allTags.map((t) => box(
    `${esc(t)} (${tagMap[t].length})`,
    `<div class="files">\n${tagMap[t].slice().sort(byTitle).map((n) => `  <a class="file" href="${n.id}.html"><span class="nm">${esc(n.title)}</span></a>`).join('\n')}\n</div>`,
    false,
  )),
].join('\n\n');

writeFileSync(join(OUT, 'index.html'), shell('rhizome', '../', indexMain, side('')));
console.log('ok rhizome/index.html');
console.log(`\nbuilt ${notes.length} notes, ${allTags.length} tags`);
