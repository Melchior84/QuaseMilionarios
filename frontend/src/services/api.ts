import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '/api';

export const api = axios.create({
  baseURL: API_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('qm_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function toAuthenticatedUploadPath(filePath: string): string {
  if (filePath.startsWith('/api/uploads/')) {
    return filePath.replace(/^\/api/, '');
  }
  if (filePath.startsWith('/uploads/')) {
    return filePath;
  }
  return filePath;
}

export async function fetchAuthenticatedFileBlobUrl(
  filePath: string,
): Promise<string> {
  const path = toAuthenticatedUploadPath(filePath);
  const { data } = await api.get<Blob>(path, { responseType: 'blob' });
  return URL.createObjectURL(data);
}

export async function openAuthenticatedFile(filePath: string): Promise<void> {
  const blobUrl = await fetchAuthenticatedFileBlobUrl(filePath);
  window.open(blobUrl, '_blank', 'noopener,noreferrer');
  // Revoga o Blob URL após dar tempo do navegador abrir a aba
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
}

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const msg = err.response?.data?.message;
    if (Array.isArray(msg)) return msg.join(' ');
    if (typeof msg === 'string') return msg;
  }
  return fallback;
}
