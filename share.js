import { fromBase64 } from './vault.js';
import { el, hasShareContent, mediaView, textView, validMime } from './view.js';

const target = document.querySelector('#sharedItems');
try {
  const encoded = location.hash.slice(1);
  if (!encoded || encoded.length > 32000) throw new Error();
  const share = JSON.parse(new TextDecoder().decode(fromBase64(encoded)));
  if (share.version !== 1 || typeof share.title !== 'string' || !Array.isArray(share.items)) throw new Error();
  document.querySelector('#shareTitle').textContent = share.title;
  const articles = share.items.map(item => {
    const article = el('article', null, 'detail');
    article.append(el('h2', item.title), textView(item, { linkify: true }));
    if (!hasShareContent(item)) {
      article.append(el('p', 'タイトルのみが共有されています。ファイルやURLを開くには、送信元から内容を含めた共有リンクを受け取ってください。', 'hint'));
    }
    for (const file of item.files) {
      if (!validMime.has(file.mime)) continue;
      const url = URL.createObjectURL(new Blob([fromBase64(file.data)], { type: file.mime }));
      article.append(mediaView(file, url));
    }
    return article;
  });
  target.replaceChildren(...articles);
} catch {
  target.replaceChildren(el('p', '共有リンクを読み込めません。送信元から完全なURLを受け取ってください。', 'share-error'));
}
