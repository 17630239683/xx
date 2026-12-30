import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { authApi } from '@/api';
import { TOKEN_KEY } from '@/api/http';
import type { Role, User } from '@/types';

export const HOME_OF: Record<Role, string> = { teacher: '/dashboard', student: '/dashboard', admin: '/dashboard' };
export const ROLE_LABEL: Record<Role, string> = { teacher: '授课教师', student: '学员', admin: '管理员' };

export const useUserStore = defineStore('user', () => {
  const token = ref<string>(localStorage.getItem(TOKEN_KEY) || '');
  const user = ref<User | null>(null);
  const role = computed<Role | null>(() => user.value?.role ?? null);
  const isLogin = computed(() => !!token.value && !!user.value);

  async function login(username: string, password: string) {
    const r = await authApi.login(username, password);
    token.value = r.token;
    user.value = r.user;
    localStorage.setItem(TOKEN_KEY, r.token);
    return r.user;
  }
  async function restore() {
    if (!token.value) return false;
    try { user.value = await authApi.me(); return true; }
    catch { clear(); return false; }
  }
  async function logout() {
    try { await authApi.logout(); } catch { /* 离线也允许退出 */ }
    clear();
  }
  function clear() {
    token.value = ''; user.value = null; localStorage.removeItem(TOKEN_KEY);
  }
  return { token, user, role, isLogin, login, restore, logout, clear };
});
