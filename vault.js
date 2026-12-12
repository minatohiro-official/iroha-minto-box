const encoder = new TextEncoder();
const decoder = new TextDecoder();
const version = 1;
const marker = 'iroha-minto-box-v1';
const stores = ['settings', 'records', 'files'];

export function base64(bytes) {
  const array = new Uint8Array(bytes);
  const chunks = [];
  for (let start = 0; start < array.length; start += 16384) {
    chunks.push(String.fromCharCode(...array.subarray(start, start + 16384)));
  }
  return btoa(chunks.join(''));
}

export function fromBase64(value) {
  return Uint8Array.from(atob(value), character => character.charCodeAt(0));
}

export function openVault(owner = '') {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('iroha-minto-box-v1:' + location.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/') + owner, version);
    request.onupgradeneeded = () => {
      for (const name of stores) request.result.createObjectStore(name, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function transaction(db, names, mode, operations) {
  const tx = db.transaction(names, mode);
  const completion = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error('保存が中断されました。'));
  });
  let result;
  try {
    const request = operations(name => tx.objectStore(name), tx);
    if (request instanceof IDBRequest) {
      request.onsuccess = () => { result = request.result; };
    } else {
      result = request;
    }
  } catch (error) {
    tx.abort();
    await completion.catch(() => {});
    throw error;
  }
  await completion;
  return result;
}

export function read(db, store, id) {
  return transaction(db, [store], 'readonly', get => id === undefined ? get(store).getAll() : get(store).get(id));
}

export async function deriveKey(password, salt) {
  const seed = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    seed, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}

export async function seal(key, id, bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(id) }, key, bytes);
  return { id, iv, data };
}

export async function unseal(key, record) {
  const data = record.data instanceof Blob ? await record.data.arrayBuffer() : record.data;
  return crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: record.iv, additionalData: encoder.encode(record.id) },
    key, data
  );
}

export function sealJson(key, id, value) {
  return seal(key, id, encoder.encode(JSON.stringify(value)));
}

export async function unsealJson(key, record) {
  return JSON.parse(decoder.decode(await unseal(key, record)));
}

export async function createVault(db, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(password, salt);
  const check = await sealJson(key, 'vault', marker);
  await transaction(db, ['settings'], 'readwrite', get => get('settings').add({ ...check, salt }));
  return key;
}

export async function verifyVault(config, password) {
  const key = await deriveKey(password, config.salt);
  if (await unsealJson(key, config) !== marker) throw new Error('パスフレーズを確認してください。');
  return key;
}

export async function backupVault(db) {
  const tx = db.transaction(stores, 'readonly');
  const requests = [
    tx.objectStore('settings').get('vault'),
    tx.objectStore('records').getAll(),
    tx.objectStore('files').getAll()
  ];
  const [config, records, files] = await Promise.all(requests.map(request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  })));
  const parts = [];
  function describe(record) {
    const length = record.data instanceof Blob ? record.data.size : record.data.byteLength;
    parts.push(record.data);
    return { id: record.id, iv: base64(record.iv), length };
  }
  const header = encoder.encode(JSON.stringify({
    marker, salt: base64(config.salt), config: describe(config),
    records: records.map(describe), files: files.map(describe)
  }));
  const prefix = new DataView(new ArrayBuffer(4));
  prefix.setUint32(0, header.length);
  return new Blob([prefix.buffer, header, ...parts], { type: 'application/octet-stream' });
}

export async function restoreVault(db, file, password) {
  if (file.size < 5) throw new Error('バックアップファイルを確認してください。');
  const length = new DataView(await file.slice(0, 4).arrayBuffer()).getUint32(0);
  if (length > 20 * 1024 * 1024 || length + 4 > file.size) throw new Error('バックアップの形式を確認してください。');
  const header = JSON.parse(await file.slice(4, 4 + length).text());
  if (header.marker !== marker || !Array.isArray(header.records) || !Array.isArray(header.files)) {
    throw new Error('イロハミント Box のバックアップを選択してください。');
  }
  let offset = 4 + length;
  function unpack(value) {
    const { id, iv, length: bytes } = value;
    const decodedIv = fromBase64(iv);
    if (typeof id !== 'string' || !Number.isSafeInteger(bytes) || bytes < 16 || offset + bytes > file.size || decodedIv.length !== 12) {
      throw new Error('バックアップファイルが壊れています。');
    }
    const data = file.slice(offset, offset + bytes);
    offset += bytes;
    return { id, iv: decodedIv, data };
  }
  const config = { ...unpack(header.config), salt: fromBase64(header.salt) };
  const records = header.records.map(unpack);
  const files = header.files.map(unpack);
  if (offset !== file.size || config.id !== 'vault' || config.salt.length !== 16) {
    throw new Error('バックアップファイルが壊れています。');
  }
  await verifyVault(config, password);
  await transaction(db, stores, 'readwrite', get => {
    get('settings').add(config);
    for (const record of records) get('records').add({ ...record, revision: crypto.randomUUID() });
    for (const entry of files) get('files').add(entry);
  });
}

export async function changeRecord(db, id, revision, replacement, added = [], removed = []) {
  let conflict = false;
  try {
    await transaction(db, ['records', 'files'], 'readwrite', (get, tx) => {
      const records = get('records');
      const files = get('files');
      const check = records.get(id);
      check.onsuccess = () => {
        if (check.result?.revision !== revision) {
          conflict = true;
          tx.abort();
          return;
        }
        if (replacement) records.put({ ...replacement, revision: crypto.randomUUID() });
        else records.delete(id);
        for (const file of added) files.add(file);
        for (const fileId of removed) files.delete(fileId);
      };
    });
  } catch (error) {
    if (conflict) throw new Error('別のタブで更新されました。画面を閉じ、開き直してください。');
    throw error;
  }
}
