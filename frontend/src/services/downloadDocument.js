import api from './api.js';

export async function downloadDocument(id, title, extension = 'pdf') {
  const response = await api.get(`/documents/${encodeURIComponent(id)}/pdf`, { responseType: 'blob' });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  const name = title.replace(/[\\/:*?"<>|]/g, '_');
  link.href = url;
  link.download = `${name}.${extension}`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
