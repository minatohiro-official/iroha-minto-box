export const commercial = Boolean(document.querySelector('meta[name="iroha-commercial"]'));

export async function cloudRequest(path, { method = 'GET', owner, data, image, title } = {}) {
  const headers = {};
  if (owner) headers['X-Iroha-Account'] = owner.id;
  if (data) headers['Content-Type'] = 'application/json';
  if (image) {
    headers['Content-Type'] = 'image/jpeg';
    headers['X-Iroha-Title'] = encodeURIComponent(title);
  }
  const response = await fetch('/api/' + path, {
    method, headers, body: image || (data ? JSON.stringify(data) : undefined),
    credentials: 'same-origin', cache: 'no-store'
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || '処理できませんでした。しばらくしてからお試しください。');
  return result;
}
