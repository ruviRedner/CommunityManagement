/** The opaque HttpOnly session cookie is deliberately absent from this contract. */
export interface AuthSession { username: string; csrfToken: string; expiresAt: string; }
export interface LoginInput { username: string; password: string; }
