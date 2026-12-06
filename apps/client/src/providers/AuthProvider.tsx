import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { QueryClientProvider } from '@tanstack/react-query';
import { Alert, Button, Spin } from 'antd';
import type { AuthSession, LoginInput } from '@community-management/shared-types';
import { getSession, login, logout } from '../api/auth/auth.api';
import { advanceAuthGeneration, authGeneration, listenForUnauthorized } from '../api/axios-instance';
import { createQueryClient } from './query-client';

type State = 'checking' | 'authenticated' | 'anonymous' | 'error';
interface AuthContextValue { state: State; message?: string; signIn: (input: LoginInput) => Promise<boolean>; signOut: () => Promise<void>; }
const AuthContext = createContext<AuthContextValue | undefined>(undefined);
export const useAuth = () => {
  const value = useContext(AuthContext);
  if (!value) throw new Error('Authentication provider missing');
  return value;
};
export function AuthProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<State>('checking');
  const [expiration, setExpiration] = useState<{ generation: number; expiresAt: string } | null>(null);
  const [message, setMessage] = useState<string>();
  const [client, setClient] = useState(createQueryClient);
  const clientRef = useRef(client);
  const pending = useRef<number | null>(null);
  const writing = useRef(false);
  const checkSequence = useRef(0);
  const channel = useRef<BroadcastChannel | null>(null);
  const sessionRef = useRef<AuthSession | null>(null);
  const reset = useCallback((next: State, notice?: string) => {
    advanceAuthGeneration();
    pending.current = null;
    sessionRef.current = null;
    setExpiration(null);
    void clientRef.current.cancelQueries();
    clientRef.current.clear();
    const fresh = createQueryClient(); clientRef.current = fresh; setClient(fresh);
    setState(next); setMessage(notice);
  }, []);
  const accept = useCallback((session: AuthSession) => {
    const generation = advanceAuthGeneration(session.csrfToken);
    setExpiration({ generation, expiresAt: session.expiresAt });
    sessionRef.current = session;
    setState('authenticated'); setMessage(undefined);
  }, []);
  const check = useCallback(async (notification = false) => {
    if (writing.current || (notification && !sessionRef.current) || (pending.current !== null && !notification)) return;
    const current = authGeneration();
    const sequence = ++checkSequence.current;
    pending.current = current;
    try {
      const session = await getSession();
      if (current !== authGeneration() || sequence !== checkSequence.current) return;
      // Focus checks keep the current generation/cache when the session is unchanged.
      if (sessionRef.current?.csrfToken === session.csrfToken) { setState('authenticated'); return; }
      reset('checking'); accept(session);
    } catch (error) {
      if (current !== authGeneration() || sequence !== checkSequence.current) return;
      if (axios.isAxiosError(error) && error.response?.status === 401) reset('anonymous', sessionRef.current ? 'ההתחברות הסתיימה. יש להתחבר שוב' : undefined);
      else reset('error', 'לא ניתן לאמת את ההתחברות');
    } finally { if (sequence === checkSequence.current && pending.current === current) pending.current = null; }
  }, [accept, reset]);
  useEffect(() => {
    const remove = listenForUnauthorized(() => reset('anonymous', 'ההתחברות הסתיימה. יש להתחבר שוב'));
    if (typeof BroadcastChannel !== 'undefined') {
      const broadcast = new BroadcastChannel('community-auth'); channel.current = broadcast;
      // Notifications carry no session identity: revalidate instead of revoking a newer login.
      broadcast.onmessage = event => { if (event.data === 'logout') void check(true); };
    }
    void check();
    const focus = () => { if (sessionRef.current) void check(); };
    window.addEventListener('focus', focus);
    return () => { remove(); window.removeEventListener('focus', focus); channel.current?.close(); channel.current = null; advanceAuthGeneration(); pending.current = null; };
  }, [check, reset]);
  useEffect(() => {
    if (state !== 'authenticated' || !expiration) return;
    const delay = Date.parse(expiration.expiresAt) - Date.now();
    const timer = window.setTimeout(() => {
      if (expiration.generation === authGeneration()) reset('anonymous', 'ההתחברות הסתיימה. יש להתחבר שוב');
    }, Math.max(0, delay));
    return () => window.clearTimeout(timer);
  }, [state, expiration, reset]);
  const signIn = async (input: LoginInput): Promise<boolean> => {
    if (pending.current !== null || writing.current) return false;
    writing.current = true;
    reset('anonymous');
    const current = authGeneration();
    pending.current = current;
    try {
      const session = await login(input);
      if (current === authGeneration()) { accept(session); return true; }
      return false;
    } catch (error) {
      if (current !== authGeneration()) return false;
      setMessage(axios.isAxiosError(error) && error.response?.status === 401 ? 'פרטי ההתחברות שגויים' : axios.isAxiosError(error) && error.response?.status === 429 ? 'יותר מדי ניסיונות. יש לנסות מאוחר יותר' : 'לא ניתן להתחבר כעת. יש לנסות שוב');
      return false;
    } finally { writing.current = false; if (pending.current === current) pending.current = null; }
  };
  const signOut = async () => {
    if (writing.current) return;
    writing.current = true;
    // Invalidate old requests immediately, retaining CSRF only for logout.
    advanceAuthGeneration(sessionRef.current?.csrfToken);
    setState('checking');
    void clientRef.current.cancelQueries(); clientRef.current.clear();
    const current = authGeneration();
    pending.current = current;
    try {
      await logout();
      if (current === authGeneration()) { channel.current?.postMessage('logout'); reset('anonymous'); }
    } catch (error) {
      if (current === authGeneration()) {
        channel.current?.postMessage('logout');
        reset('anonymous', axios.isAxiosError(error) && error.response?.status === 401 ? undefined : 'הנתונים הוסתרו, אך לא ניתן לאשר יציאה מהשרת. יש להתחבר ולנסות לצאת שוב');
      }
    } finally { writing.current = false; if (pending.current === current) pending.current = null; }
  };
  return <AuthContext.Provider value={{ state, message, signIn, signOut }}>
    {state === 'checking' ? <div className="full-screen-state" role="status" aria-label="בודק התחברות"><Spin size="large" /></div> : state === 'error' ? <><Alert title={message} type="error" /><Button onClick={() => { setState('checking'); void check(); }}>נסה שוב</Button></> : <QueryClientProvider client={client}>{children}</QueryClientProvider>}
  </AuthContext.Provider>;
}
