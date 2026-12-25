const base = import.meta.env.VITE_API_URL || '/api';
export async function api<T = any>(path: string, body?: unknown, method?: string): Promise<T> {
  const headers: Record<string,string> = {};
  const key = sessionStorage.getItem('workspace-key'); if (key) headers['X-Workspace-Key'] = key;
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetch(base + path, {
    method: method || (body ? 'POST' : 'GET'), headers,
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({ error: `Request failed (${response.status})` }));
    throw new Error(result.error || 'Request failed');
  }
  return response.status === 204 ? undefined as T : response.json();
}
export async function download(path: string, filename: string) {
  const response = await fetch(base + path, { headers: { 'X-Workspace-Key': sessionStorage.getItem('workspace-key') || '' } });
  if (!response.ok) throw new Error('Export failed. Check workspace access and experiment status.');
  const url = URL.createObjectURL(await response.blob()), a = document.createElement('a');
  a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}
export const names: Record<string,string> = {
  logistic: 'Logistic regression', svm: 'RBF support vector machine', forest: 'Random forest',
  'quantum-kernel': 'Quantum kernel SVM', vqc: 'Variational quantum classifier', hybrid: 'Hybrid neural–quantum',
};
export const colors = ['#087F8C','#102A43','#B16C35','#7564A8','#758D55','#B45362'];
export const pct = (v: number | null | undefined) => v == null ? '—' : `${(v * 100).toFixed(1)}%`;
export const num = (v: number) => v?.toLocaleString(undefined, { maximumFractionDigits: 3 }) ?? '—';
