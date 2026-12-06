import type { AuthSession, LoginInput } from '@community-management/shared-types';
import { axiosInstance } from '../axios-instance';
export const getSession = async (): Promise<AuthSession> => (await axiosInstance.get<AuthSession>('/auth/session')).data;
export const login = async (input: LoginInput): Promise<AuthSession> => (await axiosInstance.post<AuthSession>('/auth/login', input)).data;
export const logout = async (): Promise<void> => { await axiosInstance.post('/auth/logout'); };
