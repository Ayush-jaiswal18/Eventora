export type UserRole = "USER" | "ADMIN";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokens {
  token: string;
}

export function getRoleHomePath(role: UserRole): string {
  return role === "ADMIN" ? "/admin" : "/events";
}
