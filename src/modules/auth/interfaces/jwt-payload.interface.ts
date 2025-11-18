export interface JwtPayload {
  sub: string; // user id
  email: string;
  username: string;
  role: string;
  type: 'access' | 'refresh';
  iat?: number;
  exp?: number;
}
