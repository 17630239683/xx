import axios, { type AxiosInstance } from 'axios';
import { ElMessage } from 'element-plus';
import type { ApiResult } from '@/types';

export const TOKEN_KEY = 'tp_token';
export const SHARE_KEY = 'tp_sharecode';

/* 分享链接的 sharecode 只在首次进入时出现在地址栏；SPA 路由跳转会丢掉它。
   这里先落到 sessionStorage，再由请求拦截器统一附加，避免网关会话失效后接口被拦。 */
const shareFromUrl = new URLSearchParams(location.search).get('sharecode');
if (shareFromUrl) sessionStorage.setItem(SHARE_KEY, shareFromUrl);
export const shareCode = () => sessionStorage.getItem(SHARE_KEY) || '';

const http: AxiosInstance = axios.create({ baseURL: '/api', timeout: 15000 });

http.interceptors.request.use((cfg) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  const share = shareCode();
  if (share) cfg.params = { ...(cfg.params || {}), sharecode: share };
  return cfg;
});

http.interceptors.response.use(
  (res) => {
    const body = res.data as ApiResult<unknown>;
    if (body && body.code !== 0) {
      ElMessage.error(body.message || '请求失败');
      return Promise.reject(new Error(body.message));
    }
    return res;
  },
  (err) => {
    const status = err?.response?.status;
    const raw = err?.response?.data;
    const gatewayBlocked = (status === 401 || status === 403) &&
      (typeof raw === 'string' ? /链接不完整|sharecode/i.test(raw) : !raw?.message);
    const msg = (raw && typeof raw === 'object' && raw.message) ||
      (gatewayBlocked ? '分享链接不完整，请用完整分享链接重新打开' : err.message || '网络异常');
    if (status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      const share = shareCode();
      if (location.pathname !== '/login') location.href = '/login' + (share ? '?sharecode=' + encodeURIComponent(share) : '');
    }
    if (gatewayBlocked) ElMessage.error(msg);
    else if (status === 403) ElMessage.warning(msg);
    else if (status !== 401) ElMessage.error(msg);
    return Promise.reject(err);
  },
);

/** 统一取 data，页面层不感知 {code,message,data} 包装 */
export async function get<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  return (await http.get<ApiResult<T>>(url, { params })).data.data;
}
export async function post<T>(url: string, body?: unknown): Promise<T> {
  return (await http.post<ApiResult<T>>(url, body)).data.data;
}
export async function put<T>(url: string, body?: unknown): Promise<T> {
  return (await http.put<ApiResult<T>>(url, body)).data.data;
}
export async function del<T>(url: string): Promise<T> {
  return (await http.delete<ApiResult<T>>(url)).data.data;
}
export default http;
