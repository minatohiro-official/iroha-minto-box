export const kinds = {
  all: ['すべてのデータ', '▦'],
  image: ['写真', '▧'],
  video: ['動画', '▷'],
  audio: ['音声', '♫'],
  pdf: ['PDF', '▤'],
  note: ['メモ', '≡']
};

const formats = new Map(Object.entries({
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
  webp: 'image/webp', avif: 'image/avif', bmp: 'image/bmp', heic: 'image/heic',
  heif: 'image/heif', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime',
  webm: 'video/webm', ogv: 'video/ogg', mp3: 'audio/mpeg', m4a: 'audio/mp4',
  aac: 'audio/aac', wav: 'audio/wav', flac: 'audio/flac', ogg: 'audio/ogg',
  opus: 'audio/ogg', oga: 'audio/ogg', pdf: 'application/pdf'
}));
export const validMime = new Set(formats.values());
export const accept = [...formats.keys()].map(extension => '.' + extension).join(',');

export function mediaType(file) {
  if (validMime.has(file.type)) return file.type;
  return formats.get(file.name.split('.').pop().toLowerCase());
}

export function kindOf(mime) {
  return mime === 'application/pdf' ? 'pdf' : mime.split('/')[0];
}

export function el(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined && text !== null) element.textContent = text;
  if (className) element.className = className;
  return element;
}

export function button(label, action, style = 'minor') {
  const element = el('button', label, 'button ' + style);
  element.type = 'button';
  element.addEventListener('click', action);
  return element;
}

export function download(url, name) {
  const link = el('a');
  link.href = url;
  link.download = name;
  link.click();
}

export function mediaView(file, url) {
  const root = el('figure', null, 'media');
  root.append(el('figcaption', file.name));
  const kind = kindOf(file.mime);
  const media = el({ image: 'img', video: 'video', audio: 'audio', pdf: 'iframe' }[kind]);
  if (kind === 'image') media.alt = file.name;
  if (kind === 'audio' || kind === 'video') {
    media.controls = true;
    media.preload = 'metadata';
    if (kind === 'video') media.playsInline = true;
  }
  if (kind === 'pdf') media.title = file.name;
  media.src = url;
  root.append(media);
  const actions = el('div', null, 'actions');
  const save = el('a', 'ダウンロード', 'button minor');
  save.href = url;
  save.download = file.name;
  actions.append(save);
  if (kind === 'pdf') {
    const open = el('a', 'PDFを別タブで開く', 'button minor');
    open.href = url;
    open.target = '_blank';
    open.rel = 'noopener noreferrer';
    actions.append(open);
  }
  root.append(actions);
  return root;
}

export function hasShareContent(item) {
  return Boolean(item.notes || item.tags.length || item.fields.length || item.files.length);
}

function appendLinkedText(element, text) {
  let offset = 0;
  for (const match of text.matchAll(/https?:\/\/[^\s<>"'、。，；！？「」【】（）]+/gi)) {
    const value = match[0].replace(/[.,!?;]+$/, '');
    let url;
    try { url = new URL(value); } catch { continue; }
    if (!['https:', 'http:'].includes(url.protocol)) continue;
    const link = el('a', value);
    link.href = url.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    element.append(text.slice(offset, match.index), link);
    offset = match.index + value.length;
  }
  element.append(text.slice(offset));
}

export function textView(item, { linkify = false } = {}) {
  function renderText(tag, value) {
    const element = el(tag);
    if (linkify) appendLinkedText(element, value);
    else element.textContent = value;
    return element;
  }
  const fragment = document.createDocumentFragment();
  if (item.tags.length) {
    const pills = el('div', null, 'pills');
    pills.append(...item.tags.map(tag => el('span', tag, 'pill')));
    fragment.append(pills);
  }
  if (item.notes) fragment.append(renderText('p', item.notes));
  if (item.fields.length) {
    const fields = el('dl');
    for (const field of item.fields) fields.append(el('dt', field.name), renderText('dd', field.value));
    fragment.append(fields);
  }
  return fragment;
}
