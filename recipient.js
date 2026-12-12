import { el, mediaView } from './view.js';

const content = document.getElementById('recipientContent');
try {
  const id = location.pathname.split('/').pop();
  const response = await fetch('/api/shared/' + id, { credentials: 'omit', cache: 'no-store' });
  if (response.status === 404) {
    throw new Error('この写真の共有は終了しました。必要な場合は、送信元に新しいリンクを依頼してください。');
  }
  if (!response.ok) throw new Error('写真を読み込めませんでした。時間をおいて再度お試しください。');
  const photo = await response.json();
  document.getElementById('recipientTitle').textContent = photo.title;
  const media = mediaView({ name: '共有写真.jpg', mime: 'image/jpeg' }, photo.image);
  media.querySelector('img').addEventListener('error', () => {
    content.textContent = '写真を表示できません。ページを再読み込みして、共有期限を確認してください。';
  });
  const date = new Intl.DateTimeFormat('ja-JP', { dateStyle: 'long', timeStyle: 'short' });
  content.replaceChildren(media, el('p', '共有期限 ' + date.format(photo.expires), 'hint'));
} catch (error) {
  content.textContent = error.message;
}
