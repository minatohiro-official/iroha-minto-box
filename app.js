import { commercial, cloudRequest } from './commercial.js';
import {
  backupVault, base64, changeRecord, createVault, openVault, read, restoreVault,
  seal, sealJson, unseal, unsealJson, verifyVault
} from './vault.js';
import { accept, button, download, el, hasShareContent, kindOf, kinds, mediaType, mediaView, textView } from './view.js';

const $ = id => document.getElementById(id);
const maxFile = 64 * 1024 * 1024;
const maxShareLength = 32000;
const idleMs = 10 * 60 * 1000;
const dateFormat = new Intl.DateTimeFormat('ja-JP', { dateStyle: 'medium' });
let owner = null;
let channel = null;
const state = { db: null, key: null, config: null, items: [], collections: [], view: 'all', busy: false, renderVersion: 0 };
const modalUrls = [];
let noticeTimer;
let idleTimer;

function notice(message, error = false) {
  clearTimeout(noticeTimer);
  const box = $('modal').open ? $('modalNotice') : $('notice');
  $('notice').hidden = true;
  $('modalNotice').hidden = true;
  box.hidden = false;
  box.classList.toggle('error', error);
  box.setAttribute('role', error ? 'alert' : 'status');
  box.textContent = message;
  if ($('modal').open) box.scrollIntoView({ block: 'nearest' });
  if (box.id === 'notice') noticeTimer = setTimeout(() => { box.hidden = true; }, 6500);
}

function report(error) {
  const messages = {
    QuotaExceededError: 'ブラウザの保存容量が不足しています。空き容量を確認してください。',
    ConstraintError: 'このボックスは別のタブで作成されています。再読み込みしてください。',
    OperationError: '暗号化データを開けません。パスフレーズとファイルを確認してください。'
  };
  notice(Object.hasOwn(messages, error.name) ? messages[error.name] : error.message || '処理を完了できませんでした。', true);
}

async function guarded(event, action) {
  event?.preventDefault();
  if (state.busy) return;
  state.busy = true;
  const container = event?.currentTarget;
  const controls = container instanceof HTMLFormElement ? [...container.elements] : container instanceof HTMLButtonElement ? [container] : [];
  const enabled = controls.filter(control => !control.disabled);
  enabled.forEach(control => { control.disabled = true; });
  try { await action(); } catch (error) { report(error); } finally {
    state.busy = false;
    enabled.forEach(control => { control.disabled = false; });
    restartIdle();
  }
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes.toLocaleString('ja-JP') + ' B';
  const units = ['KB', 'MB', 'GB', 'TB'];
  let scaled = bytes / 1024;
  let unit = 0;
  while (scaled >= 1024 && unit < units.length - 1) {
    scaled /= 1024;
    unit++;
  }
  return scaled.toLocaleString('ja-JP', { maximumFractionDigits: 1 }) + ' ' + units[unit];
}

function itemSize(item) {
  return item.files.reduce((total, file) => total + file.size, 0);
}

async function refresh() {
  const key = state.key;
  const renderVersion = ++state.renderVersion;
  const encrypted = await read(state.db, 'records');
  const records = await Promise.all(encrypted.map(async entry => ({ ...await unsealJson(key, entry), revision: entry.revision })));
  if (state.key !== key || renderVersion !== state.renderVersion) return;
  state.items = records.filter(entry => entry.type === 'item');
  state.collections = records.filter(entry => entry.type === 'collection').sort((a, b) => a.name.localeCompare(b.name, 'ja'));
  if (!Object.hasOwn(kinds, state.view) && !state.collections.some(collection => collection.id === state.view)) state.view = 'all';
  render();
}

async function saved(message) {
  closeDialog();
  channel?.postMessage('changed');
  await refresh();
  notice(message);
}

function gate() {
  const exists = Boolean(state.config);
  $('gate').hidden = false;
  $('workspace').hidden = true;
  $('nav').hidden = true;
  $('lock').hidden = true;
  $('settings').hidden = true;
  $('unlockForm').hidden = false;
  $('gateTitle').textContent = exists ? 'ボックスのロックを解除' : '自分のボックスを作る';
  $('gateHelp').textContent = exists
    ? '保存したデータを、このブラウザで開きます。'
    : '12文字以上のパスフレーズを設定します。忘れた場合は復元できません。';
  $('password').autocomplete = exists ? 'current-password' : 'new-password';
  $('password').minLength = exists ? 0 : 12;
  $('repeatLabel').hidden = exists;
  $('repeat').required = !exists;
  $('restoreGate').hidden = exists;
  $('unlockButton').textContent = exists ? 'ロックを解除する' : 'ボックスを作成';
  $('crumb').textContent = '個人用ライブラリ';
}

function lockVault(message = 'ボックスをロックしました。') {
  if (state.busy || !state.key) return;
  clearTimeout(idleTimer);
  state.key = null;
  state.items = [];
  state.collections = [];
  state.view = 'all';
  closeDialog();
  $('results').replaceChildren();
  $('collections').replaceChildren();
  $('types').replaceChildren();
  $('stats').replaceChildren();
  $('tagFilter').replaceChildren();
  $('listTitle').textContent = '登録データ';
  $('viewTitle').textContent = 'マイライブラリ';
  $('query').value = '';
  gate();
  notice(message);
}

function restartIdle() {
  clearTimeout(idleTimer);
  if (state.key) idleTimer = setTimeout(() => lockVault('操作がなかったためロックしました。'), idleMs);
}

function navButton(id, name, icon, count) {
  const control = el('button', null, 'nav-button');
  control.type = 'button';
  control.setAttribute('aria-current', String(state.view === id));
  const iconElement = el('span', icon, 'nav-icon');
  iconElement.setAttribute('aria-hidden', 'true');
  control.append(iconElement, el('span', name), el('small', count));
  control.addEventListener('click', () => {
    state.view = id;
    $('query').value = '';
    $('tagFilter').value = '';
    render();
  });
  return control;
}

function inKind(item, kind) {
  if (kind === 'all') return true;
  if (kind === 'note') return item.files.length === 0;
  return item.files.some(file => kindOf(file.mime) === kind);
}

function stat(icon, label, value) {
  const node = el('div', null, 'stat');
  const figure = el('span', icon, 'stat-icon');
  figure.setAttribute('aria-hidden', 'true');
  const text = el('div');
  text.append(el('p', label), el('strong', value));
  node.append(figure, text);
  return node;
}

function render() {
  const collection = state.collections.find(entry => entry.id === state.view);
  const type = Object.hasOwn(kinds, state.view) ? kinds[state.view] : kinds.all;
  const source = state.items.filter(item => collection ? item.collections.includes(collection.id) : inKind(item, state.view));
  $('crumb').textContent = collection ? 'コレクション' : '個人用ライブラリ';
  $('viewTitle').textContent = collection?.name || (state.view === 'all' ? 'マイライブラリ' : type[0]);
  $('viewSubtitle').textContent = collection ? collection.notes : 'ファイルと記録をまとめて管理';
  $('collectionActions').hidden = !collection;
  $('shareCollection').disabled = source.length === 0;
  $('types').replaceChildren(...Object.entries(kinds).map(([id, [name, icon]]) => navButton(id, name, icon, state.items.filter(item => inKind(item, id)).length)));
  $('collections').replaceChildren(...state.collections.map(entry => navButton(entry.id, entry.name, '◇', state.items.filter(item => item.collections.includes(entry.id)).length)));
  $('stats').replaceChildren(
    stat('▦', '登録件数', state.items.length.toLocaleString('ja-JP') + ' 件'),
    stat('◇', 'コレクション', state.collections.length.toLocaleString('ja-JP') + ' 件'),
    stat('◴', 'ファイル容量', formatSize(state.items.reduce((total, item) => total + itemSize(item), 0)))
  );
  const selectedTag = $('tagFilter').value;
  const tags = [...new Set(source.flatMap(item => item.tags))].sort((a, b) => a.localeCompare(b, 'ja'));
  $('tagFilter').replaceChildren(new Option('すべてのタグ', ''), ...tags.map(tag => new Option(tag, tag)));
  if (tags.includes(selectedTag)) $('tagFilter').value = selectedTag;
  const normalize = value => value.normalize('NFKC').toLocaleLowerCase('ja');
  const tokens = normalize($('query').value.trim()).split(/\s+/).filter(Boolean);
  const tag = $('tagFilter').value;
  const results = source.filter(item => {
    if (tag && !item.tags.includes(tag)) return false;
    const text = normalize([item.title, item.notes, ...item.tags, ...item.files.map(file => file.name),
      ...item.fields.flatMap(field => [field.name, field.value])].join(' '));
    return tokens.every(token => text.includes(token));
  });
  const comparators = {
    new: (a, b) => b.created - a.created,
    old: (a, b) => a.created - b.created,
    name: (a, b) => a.title.localeCompare(b.title, 'ja'),
    size: (a, b) => itemSize(b) - itemSize(a)
  };
  results.sort(comparators[$('sort').value]);
  $('resultCount').textContent = results.length + ' / ' + source.length + ' 件';
  $('results').replaceChildren(...results.map(itemCard));
  $('empty').hidden = results.length !== 0;
  $('emptyTitle').textContent = tokens.length || tag ? '該当するデータがありません' : '登録データはまだありません';
  $('emptyDescription').textContent = tokens.length || tag ? '検索語やタグを変えてお試しください。' : '写真・動画・音声・PDFや、メモだけでも登録できます。';
  $('emptyAdd').hidden = Boolean(tokens.length || tag);
}

function itemCard(item) {
  const kindsUsed = [...new Set(item.files.map(file => kindOf(file.mime)))];
  if (!kindsUsed.length) kindsUsed.push('note');
  const control = el('button', null, 'item');
  control.type = 'button';
  const badges = el('div', null, 'pills');
  badges.append(...kindsUsed.map(kind => el('span', kinds[kind][0], 'pill')));
  const tags = el('div', null, 'pills');
  tags.append(...item.tags.slice(0, 4).map(tag => el('span', '#' + tag, 'pill')));
  control.append(badges, el('span', item.title, 'item-title'),
    el('span', dateFormat.format(item.created) + ' · ' + formatSize(itemSize(item)), 'item-meta'));
  if (item.tags.length) control.append(tags);
  control.addEventListener('click', () => itemDetail(item));
  return control;
}

function clearModal() {
  for (const url of modalUrls.splice(0)) URL.revokeObjectURL(url);
  $('modalContent').replaceChildren();
  $('modalNotice').hidden = true;
  $('modalNotice').textContent = '';
}

function closeDialog() {
  if ($('modal').open) $('modal').close();
  clearModal();
}

function showDialog(title, content) {
  clearModal();
  $('modalTitle').textContent = title;
  $('modalContent').append(content);
  if (!$('modal').open) $('modal').showModal();
  $('modal').scrollTop = 0;
}

function input(labelText, value = '', options = {}) {
  const control = el(options.multiline ? 'textarea' : 'input');
  const label = el('label', labelText);
  control.value = value;
  if (options.id) control.id = options.id;
  if (options.limit) control.maxLength = options.limit;
  if (options.required) control.required = true;
  if (options.multiline) control.rows = 3;
  label.append(control);
  return { label, control };
}

function check(labelText, value, checked = false) {
  const control = el('input');
  control.type = 'checkbox';
  control.value = value;
  control.checked = checked;
  const label = el('label', null, 'check');
  label.append(control, el('span', labelText));
  return { label, control };
}

function submitButton(text) {
  const control = el('button', text, 'button primary');
  control.type = 'submit';
  return control;
}

function formActions(submit, cancel = closeDialog) {
  const actions = el('div', null, 'actions');
  actions.append(submitButton(submit), button('キャンセル', cancel));
  return actions;
}

function itemEditor(item) {
  const form = el('form', null, 'stacked');
  const title = input('タイトル', item?.title, { required: true, limit: 160 });
  const notes = input('メモ', item?.notes, { multiline: true, limit: 8000 });
  const tags = input('タグ（読点またはカンマ区切り）', item?.tags.join('、'), { limit: 700 });
  const fields = el('div');
  const fieldRows = el('div');
  const collectionFields = el('div');
  const collectionChecks = state.collections.map(collection => check(collection.name, collection.id,
    item ? item.collections.includes(collection.id) : state.view === collection.id));
  collectionFields.append(el('p', 'コレクション', 'section-label'),
    ...collectionChecks.map(entry => entry.label));
  const files = el('input');
  files.type = 'file';
  files.accept = accept;
  files.multiple = true;
  const filesLabel = el('label', '写真・動画・音声・PDF（1ファイル64 MBまで）');
  filesLabel.append(files);
  const retained = (item?.files || []).map(file => ({ file, ...check(file.name, file.id, true) }));
  const oldFiles = el('div');
  if (retained.length) oldFiles.append(el('p', '保存する既存ファイル', 'section-label'), ...retained.map(entry => entry.label));

  function addField(field = { name: '', value: '' }) {
    if (fieldRows.childElementCount >= 30) {
      notice('自由項目は30個まで追加できます。', true);
      return;
    }
    const row = el('div', null, 'field-row');
    const name = el('input');
    name.placeholder = '項目名';
    name.setAttribute('aria-label', '項目名');
    name.maxLength = 80;
    name.value = field.name;
    const value = el('input');
    value.placeholder = '内容';
    value.setAttribute('aria-label', '項目の内容');
    value.maxLength = 1000;
    value.value = field.value;
    const remove = button('×', () => row.remove());
    remove.className = 'icon-button';
    remove.setAttribute('aria-label', 'この項目を削除');
    row.append(name, value, remove);
    fieldRows.append(row);
  }

  fields.append(el('p', '自由項目', 'section-label'), fieldRows, button('＋ 項目を追加', () => addField()));
  item?.fields.forEach(addField);
  files.addEventListener('change', () => {
    if (!item && !title.control.value.trim() && files.files.length) {
      title.control.value = files.files[0].name.replace(/\.[^.]+$/, '').slice(0, 160);
    }
  });
  form.append(title.label, notes.label, tags.label, fields);
  if (collectionChecks.length) form.append(collectionFields);
  form.append(oldFiles, filesLabel, formActions('保存', item ? () => itemDetail(item) : closeDialog));
  form.addEventListener('submit', event => guarded(event, async () => {
    const name = title.control.value.trim();
    if (!name) throw new Error('タイトルを入力してください。');
    const custom = [...fieldRows.children].map(row => ({
      name: row.children[0].value.trim(), value: row.children[1].value.trim()
    })).filter(field => field.name || field.value);
    if (custom.some(field => !field.name)) throw new Error('自由項目の項目名を入力してください。');
    const metadata = [...files.files].map(file => {
      const mime = mediaType(file);
      if (!mime) throw new Error('対応形式のファイルを選択してください。');
      if (file.size > maxFile) throw new Error('1ファイルあたり64 MBまで登録できます。');
      return { id: crypto.randomUUID(), name: file.name, mime, size: file.size };
    });
    const added = [];
    let index = 0;
    for (const file of files.files) {
      const encrypted = await seal(state.key, metadata[index++].id, await file.arrayBuffer());
      added.push({ ...encrypted, data: new Blob([encrypted.data]) });
    }
    const id = item?.id || crypto.randomUUID();
    const record = {
      id, type: 'item', title: name, notes: notes.control.value.trim(),
      tags: [...new Set(tags.control.value.split(/[、,，]/).map(tag => tag.trim()).filter(Boolean))],
      fields: custom, collections: collectionChecks.filter(entry => entry.control.checked).map(entry => entry.control.value),
      files: [...retained.filter(entry => entry.control.checked).map(entry => entry.file), ...metadata],
      created: item?.created || Date.now()
    };
    const removed = retained.filter(entry => !entry.control.checked).map(entry => entry.file.id);
    await changeRecord(state.db, id, item?.revision, await sealJson(state.key, id, record), added, removed);
    await saved('データを保存しました。');
  }));
  showDialog(item ? 'データを編集' : '新しく登録', form);
}

async function fileBlob(key, file) {
  const record = await read(state.db, 'files', file.id);
  if (!record) throw new Error('添付ファイルが見つかりません。');
  return new Blob([await unseal(key, record)], { type: file.mime });
}

function itemDetail(item) {
  const detail = el('div', null, 'detail');
  const labels = state.collections.filter(collection => item.collections.includes(collection.id));
  const actions = el('div', null, 'actions');
  actions.append(button('共有リンク', () => shareEditor(item.title, [item]), 'primary'),
    button('編集', () => itemEditor(item)), button('削除', () => removeRecord(item), 'danger'));
  detail.append(actions, el('p', dateFormat.format(item.created) + (labels.length ? ' · ' + labels.map(collection => collection.name).join('、') : ''), 'hint'), textView(item));
  for (const file of item.files) {
    const placeholder = el('figure', null, 'media');
    placeholder.append(el('figcaption', file.name + ' · ' + formatSize(file.size)),
      button('プレビューを開く', async () => {
        const key = state.key;
        placeholder.lastElementChild.disabled = true;
        try {
          const blob = await fileBlob(key, file);
          if (!detail.isConnected || state.key !== key) return;
          const url = URL.createObjectURL(blob);
          modalUrls.push(url);
          placeholder.replaceWith(mediaView(file, url));
        } catch (error) {
          if (detail.isConnected && state.key === key) {
            placeholder.lastElementChild.disabled = false;
            report(error);
          }
        }
      }));
    detail.append(placeholder);
  }
  showDialog(item.title, detail);
}

function removeRecord(record) {
  const form = el('form', null, 'stacked');
  const collection = record.type === 'collection';
  form.append(el('p', collection ? 'コレクションを削除します。登録データは引き続きライブラリで開けます。' : '登録内容と添付ファイルを削除します。', 'hint'),
    formActions('削除を確定', () => collection ? collectionEditor(record) : itemDetail(record)));
  form.addEventListener('submit', event => guarded(event, async () => {
    await changeRecord(state.db, record.id, record.revision, null, [], collection ? [] : record.files.map(file => file.id));
    await saved('削除しました。');
  }));
  showDialog(record.name || record.title, form);
}

function collectionEditor(collection) {
  const form = el('form', null, 'stacked');
  const name = input('コレクション名', collection?.name, { required: true, limit: 100 });
  const notes = input('説明', collection?.notes, { multiline: true, limit: 1500 });
  form.append(name.label, notes.label, formActions('保存'));
  if (collection) form.append(button('コレクションを削除', () => removeRecord(collection), 'danger'));
  form.addEventListener('submit', event => guarded(event, async () => {
    const value = name.control.value.trim();
    if (!value) throw new Error('コレクション名を入力してください。');
    const id = collection?.id || crypto.randomUUID();
    const record = { type: 'collection', id, name: value, notes: notes.control.value.trim() };
    await changeRecord(state.db, id, collection?.revision, await sealJson(state.key, id, record));
    state.view = id;
    $('query').value = '';
    $('tagFilter').value = '';
    await saved('コレクションを保存しました。');
  }));
  showDialog(collection ? 'コレクションを編集' : 'コレクションを追加', form);
}

function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  download(url, name);
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

async function resizeSharePhoto(blob, maxBytes, qualitySteps) {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw new Error('このブラウザで写真を読み込めません。JPEGやPNGの写真を選んでください。');
    }
    const canvas = el('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('このブラウザで写真を縮小できませんでした。');
    const longest = Math.max(image.naturalWidth, image.naturalHeight);
    const sizes = qualitySteps || [[1440, 0.8], [1024, 0.76], [768, 0.7], [576, 0.66],
      [432, 0.62], [320, 0.58], [256, 0.53], [192, 0.45]];
    for (const [length, quality] of sizes) {
      const scale = Math.min(1, length / longest);
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const output = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (output?.size <= maxBytes) return output;
    }
    throw new Error('写真が共有URLに収まりません。長いメモなどを外してもう一度お試しください。');
  } finally {
    URL.revokeObjectURL(url);
  }
}

function shareEditor(title, items) {
  if (commercial) return publishPhoto(title, items);
  const form = el('form', null, 'stacked');
  const name = input('共有ページのタイトル', title, { required: true, limit: 160 });
  const attachments = items.flatMap(item => item.files.map(file => ({ item, file })));
  const attachment = el('select');
  attachment.append(new Option('添付を共有しない', ''));
  for (const { item, file } of attachments) {
    const label = items.length > 1 ? item.title + ' ／ ' + file.name : file.name;
    attachment.append(new Option(label + '（' + formatSize(file.size) + '）', file.id));
  }
  const attachmentLabel = el('label', '共有する添付（1件）');
  attachmentLabel.append(attachment);
  const options = [
    [check('メモを含める（WebサイトのURLなど）', 'notes'), item => item.notes],
    [check('タグを含める', 'tags'), item => item.tags.length],
    [check('自由項目を含める', 'fields'), item => item.fields.length]
  ];
  const [notes, tags, fields] = options.map(([option]) => option);
  const titleOnly = check('タイトルのみで共有する', 'title-only');
  const scope = el('p', '写真は1枚ずつ共有できます。URLには縮小した写真が入り、元の写真はボックスに保存されます。', 'hint');
  const result = el('div', null, 'stacked share-result');
  const linkButton = submitButton('共有リンクを作成');

  function selection() {
    return attachments.find(entry => entry.file.id === attachment.value);
  }

  function updateOptions() {
    const selected = selection();
    const source = selected ? [selected.item] : items;
    for (const [option, available] of options) {
      option.control.disabled = !source.some(available);
      option.label.hidden = option.control.disabled;
      if (option.control.disabled) option.control.checked = false;
    }
    titleOnly.label.hidden = Boolean(selected) || (!attachments.length && options.every(([option]) => option.control.disabled));
    titleOnly.control.disabled = titleOnly.label.hidden;
    if (titleOnly.label.hidden) titleOnly.control.checked = false;
  }

  form.append(name.label);
  if (attachments.length) form.append(attachmentLabel, scope);
  form.append(...options.map(([option]) => option.label), titleOnly.label,
    el('p', 'リンクを受け取った人は内容を閲覧・保存できます。作成後の取り消しはできません。', 'hint'),
    linkButton, result);
  updateOptions();
  form.addEventListener('input', event => {
    if (event.target === name.control || event.target === attachment || event.target.type === 'checkbox') {
      result.replaceChildren();
      $('modalNotice').hidden = true;
    }
    if (event.target === titleOnly.control && titleOnly.control.checked) {
      attachment.value = '';
      for (const [option] of options) option.control.checked = false;
    } else if (event.target === attachment || (event.target.type === 'checkbox' && event.target.checked)) {
      titleOnly.control.checked = false;
    }
    updateOptions();
  });
  form.addEventListener('submit', event => guarded(event, async () => {
    result.replaceChildren();
    $('modalNotice').hidden = true;
    const selected = selection();
    const source = selected ? [selected.item] : items;
    const entries = source.map(item => ({
      title: item.title, notes: notes.control.checked ? item.notes : '',
      tags: tags.control.checked ? item.tags : [], fields: fields.control.checked ? item.fields : [],
      files: []
    }));
    if (!selected && !titleOnly.label.hidden && !titleOnly.control.checked && !entries.some(hasShareContent)) {
      throw new Error('共有する添付か項目を選んでください。');
    }
    const share = { version: 1, title: name.control.value.trim(), items: entries };
    if (!share.title) throw new Error('共有ページのタイトルを入力してください。');
    const encoder = new TextEncoder();
    if (selected) {
      const file = selected.file;
      const isPhoto = kindOf(file.mime) === 'image';
      const filename = isPhoto ? file.name.replace(/\.[^.]+$/, '') + '-共有.jpg' : file.name;
      const descriptor = { name: filename, mime: isPhoto ? 'image/jpeg' : file.mime, data: '' };
      entries[0].files.push(descriptor);
      const remaining = Math.floor(maxShareLength / 4) * 3 - encoder.encode(JSON.stringify(share)).length;
      const maxBytes = Math.floor(remaining / 4) * 3;
      if (maxBytes < 1) throw new Error('共有内容が長すぎます。メモなどを外してください。');
      if (!isPhoto && file.size > maxBytes) {
        throw new Error('この添付は共有URLに収まりません。写真を1枚選ぶか、ファイルが公開されているURLをメモに入れてください。');
      }
      const original = await fileBlob(state.key, file);
      const shared = isPhoto ? await resizeSharePhoto(original, maxBytes) : original;
      descriptor.data = base64(await shared.arrayBuffer());
    }
    const encoded = base64(encoder.encode(JSON.stringify(share)));
    if (encoded.length > maxShareLength) throw new Error('共有内容が長すぎます。メモなどを外してください。');
    const url = new URL('./share.html', location.href);
    url.hash = encoded;
    const output = input('共有URL', url.href);
    output.control.readOnly = true;
    output.control.spellcheck = false;
    const copy = button('URLをコピー', async () => {
      try {
        await navigator.clipboard.writeText(url.href);
        notice('共有URLをコピーしました。');
      } catch {
        output.control.focus();
        output.control.setSelectionRange(0, output.control.value.length);
        notice('URLを選択しました。長押しして「コピー」を選べます。');
      }
    });
    const preview = el('a', '共有ページを確認', 'button minor');
    preview.href = url.href;
    preview.target = '_blank';
    preview.rel = 'noopener noreferrer';
    const shareActions = el('div', null, 'actions');
    shareActions.append(copy, preview);
    if (navigator.share) {
      shareActions.append(button('送信先を選ぶ', async () => {
        try {
          await navigator.share({ url: url.href });
        } catch (error) {
          if (error.name !== 'AbortError') notice('送信先を開けませんでした。「URLをコピー」をお試しください。', true);
        }
      }));
    }
    const ready = el('h3', '共有リンクができました');
    ready.tabIndex = -1;
    result.append(ready);
    if (selected && kindOf(selected.file.mime) === 'image') {
      result.append(el('p', '縮小した写真を「共有ページを確認」で確認できます。', 'hint'));
    }
    result.append(output.label, shareActions);
    ready.focus({ preventScroll: true });
    result.scrollIntoView({ block: 'nearest' });
  }));
  showDialog('共有リンクを作成', form);
}

async function settingsDialog() {
  const content = el('div', null, 'detail');
  content.append(el('p', 'このブラウザに暗号化して保存しています。ブラウザのデータ消去や端末変更に備え、バックアップを保存できます。復元には作成時のパスフレーズが必要です。', 'hint'),
    button('暗号化バックアップを保存', event => guarded(event, async () => {
      const backup = await backupVault(state.db);
      saveBlob(backup, 'iroha-minto-box-' + new Date().toISOString().slice(0, 10) + '.imbox');
      notice('暗号化バックアップを作成しました。');
    })));
  if (commercial) {
    content.prepend(
      el('p', owner.email, 'hint'),
      button('写真の共有管理', event => guarded(event, manageShares)),
      button('ログアウト', event => guarded(event, async () => {
        await cloudRequest('logout', { method: 'POST', owner });
        location.reload();
      }))
    );
  }
  const capacity = el('p', 'ファイル合計 ' + formatSize(state.items.reduce((sum, item) => sum + itemSize(item), 0)), 'hint');
  content.append(capacity);
  showDialog('バックアップ・設定', content);
  try {
    const quota = await navigator.storage?.estimate();
    if (quota?.quota) capacity.append(document.createTextNode(
      ' ／ ブラウザが示すサイト全体の使用量の目安 ' + formatSize(quota.usage || 0) + ' / ' + formatSize(quota.quota)
    ));
  } catch { /* Keep the exact total for saved files. */ }
}

$('unlockForm').addEventListener('submit', event => guarded(event, async () => {
  const password = $('password').value;
  const existing = state.config;
  if (!existing && (password.length < 12 || password !== $('repeat').value)) {
    throw new Error('12文字以上のパスフレーズを確認欄にも同じように入力してください。');
  }
  state.key = existing ? await verifyVault(existing, password) : await createVault(state.db, password);
  try {
    state.config = await read(state.db, 'settings', 'vault');
    await refresh();
  } catch (error) {
    state.key = null;
    throw error;
  } finally {
    $('unlockForm').reset();
  }
  $('gate').hidden = true;
  $('workspace').hidden = false;
  $('nav').hidden = false;
  $('lock').hidden = false;
  $('settings').hidden = false;
  if (!existing) navigator.storage?.persist?.().catch(() => {});
}));

$('restoreGate').addEventListener('click', () => $('restoreFile').click());
$('restoreFile').addEventListener('change', () => {
  const file = $('restoreFile').files[0];
  $('restoreFile').value = '';
  if (!file || state.config || state.busy) return;
  const form = el('form', null, 'stacked');
  const password = input('バックアップ作成時のパスフレーズ', '', { required: true });
  password.control.type = 'password';
  password.control.autocomplete = 'current-password';
  form.append(el('p', file.name, 'hint'), password.label, formActions('復元'));
  form.addEventListener('submit', event => guarded(event, async () => {
    await restoreVault(state.db, file, password.control.value);
    state.config = await read(state.db, 'settings', 'vault');
    closeDialog();
    gate();
    notice('復元しました。パスフレーズでロックを解除してください。');
  }));
  showDialog('バックアップから復元', form);
});

$('addItem').addEventListener('click', () => itemEditor());
$('emptyAdd').addEventListener('click', () => itemEditor());
$('addCollection').addEventListener('click', () => collectionEditor());
$('editCollection').addEventListener('click', () => collectionEditor(state.collections.find(entry => entry.id === state.view)));
$('shareCollection').addEventListener('click', () => {
  const collection = state.collections.find(entry => entry.id === state.view);
  if (collection) shareEditor(collection.name, state.items.filter(item => item.collections.includes(collection.id)));
});
$('settings').addEventListener('click', settingsDialog);
$('lock').addEventListener('click', () => lockVault());
$('closeModal').addEventListener('click', () => { if (!state.busy) closeDialog(); });
$('modal').addEventListener('cancel', event => { event.preventDefault(); if (!state.busy) closeDialog(); });
$('query').addEventListener('input', render);
$('sort').addEventListener('change', render);
$('tagFilter').addEventListener('change', render);
document.addEventListener('pointerdown', restartIdle);
document.addEventListener('keydown', restartIdle);
try {
  if (!crypto.subtle) throw new Error('このアプリはHTTPSまたはlocalhostで開いてください。');
  if (commercial) {
    owner = await cloudRequest('session');
  }
  if (commercial && !owner) {
    accountForm(false);
  } else {
    await startVault();
  }
} catch (error) {
  $('gate').append(el('p', 'ボックスを開けません。ブラウザの保存設定を確認し、再読み込みしてください。', 'share-error'));
  report(error);
}

async function startVault() {
  if (typeof BroadcastChannel === 'function') {
    channel = new BroadcastChannel('iroha-box:' + location.pathname.replace(/index\.html$/, '') + (owner?.id || ''));
    channel.addEventListener('message', () => { if (state.key) refresh().catch(report); });
  }
  state.db = await openVault(owner?.id);
  state.config = await read(state.db, 'settings', 'vault');
  gate();
}

function accountForm(activation) {
  $('accountForm')?.remove();
  const form = el('form', null, 'gate-form');
  form.id = 'accountForm';
  const email = input('メールアドレス', '', { required: true, limit: 254 });
  email.control.type = 'email';
  email.control.autocomplete = 'username';
  const password = input('アカウントのパスワード', '', { required: true, limit: 128 });
  password.control.type = 'password';
  password.control.autocomplete = activation ? 'new-password' : 'current-password';
  password.control.minLength = 12;
  const code = input('招待コード', '', { required: true, limit: 32 });
  code.control.autocomplete = 'off';
  form.append(el('h2', activation ? '招待コードで利用を開始' : 'アカウントにログイン'), email.label);
  if (activation) form.append(code.label);
  form.append(password.label, submitButton(activation ? '利用を開始' : 'ログイン'),
    button(activation ? 'ログインに戻る' : '招待コードを使う', () => accountForm(!activation)));
  form.addEventListener('submit', event => guarded(event, async () => {
    await cloudRequest(activation ? 'activate' : 'login', {
      method: 'POST', data: { email: email.control.value, password: password.control.value, code: code.control.value.trim() }
    });
    form.reset();
    location.reload();
  }));
  $('gate').append(form);
}

function cloudShareActions(share) {
  const actions = el('div', null, 'actions');
  const open = el('a', '共有ページを開く', 'button minor');
  open.href = share.url;
  open.rel = 'noopener noreferrer';
  open.target = '_blank';
  const copy = button('URLをコピー', async () => {
    try {
      await navigator.clipboard.writeText(share.url);
      notice('URLをコピーしました。');
    } catch {
      const field = actions.parentElement.querySelector('input');
      field?.focus();
      field?.select();
      notice('共有URLをコピーしてください。');
    }
  });
  actions.append(copy, open);
  if (navigator.share) actions.append(button('送信先を選ぶ', async () => {
    try {
      await navigator.share({ url: share.url });
    } catch (error) {
      if (error.name !== 'AbortError') notice('送信先を開けませんでした。URLをコピーしてください。', true);
    }
  }));
  return actions;
}

function cloudShareResult(share) {
  const region = el('div', null, 'detail');
  const url = input('共有URL', share.url);
  url.control.readOnly = true;
  url.control.spellcheck = false;
  region.append(el('p', '期限 ' + new Date(share.expires).toLocaleString('ja-JP'), 'hint'), url.label, cloudShareActions(share));
  return region;
}

async function manageShares() {
  const rows = await cloudRequest('photos', { owner });
  const content = el('div', null, 'detail');
  if (!rows.length) content.append(el('p', '現在共有中の写真はありません。', 'hint'));
  for (const share of rows) {
    const entry = el('article', null, 'detail media');
    entry.append(el('h3', share.title), cloudShareResult(share),
      button('共有を停止する', () => confirmStop(share), 'danger'));
    content.append(entry);
  }
  showDialog('写真の共有管理', content);
}

function confirmStop(share) {
  const form = el('form', null, 'stacked');
  form.append(el('p', 'このURLでの写真の表示を停止します。', 'hint'), formActions('共有を停止する', () => manageShares().catch(report)));
  form.addEventListener('submit', event => guarded(event, async () => {
    await cloudRequest('photos/' + share.id, { method: 'DELETE', owner });
    await manageShares();
    notice('写真の共有を停止しました。');
  }));
  showDialog(share.title, form);
}

function publishPhoto(title, items) {
  const photos = items.flatMap(item => item.files.filter(file => kindOf(file.mime) === 'image'));
  if (!photos.length) {
    showDialog('写真を共有', el('p', '共有する写真を登録してください。', 'hint'));
    return;
  }
  const form = el('form', null, 'stacked');
  const heading = input('共有ページのタイトル', title, { required: true, limit: 160 });
  const choose = el('label', '共有する写真');
  const fileChoice = el('select');
  fileChoice.required = true;
  fileChoice.append(new Option('写真を選ぶ', ''), ...photos.map(file => new Option(file.name, file.id)));
  if (photos.length === 1) fileChoice.value = photos[0].id;
  choose.append(fileChoice);
  const expiry = el('label', '有効期限');
  const days = el('select');
  days.append(new Option('24時間', '1'), new Option('7日間', '7', true, true), new Option('30日間', '30'));
  expiry.append(days);
  form.append(heading.label, choose, expiry,
    el('p', '選んだ1枚を共有用JPEGに変換してサーバーに保存します。リンクを知っている人は期限まで閲覧できます。', 'hint'),
    submitButton('写真をアップロードしてURLを作成'));
  form.addEventListener('submit', event => guarded(event, async () => {
    const file = photos.find(entry => entry.id === fileChoice.value);
    if (!file) throw new Error('共有する写真を選んでください。');
    const image = await resizeSharePhoto(await fileBlob(state.key, file), 2 * 1024 * 1024,
      [[1600, 0.88], [1600, 0.76], [1280, 0.76], [1024, 0.7]]);
    const share = await cloudRequest('photos?days=' + days.value, {
      method: 'POST', owner, image, title: heading.control.value.trim()
    });
    const content = cloudShareResult(share);
    content.append(button('共有管理を開く', event => guarded(event, manageShares)));
    showDialog('共有リンクができました', content);
  }));
  showDialog('写真を共有', form);
}
