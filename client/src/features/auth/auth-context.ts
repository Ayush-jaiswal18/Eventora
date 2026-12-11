import { createContext } from "react";
import type { AuthUser } from "./auth.types";
import type {
  SignInFormValues,
  SignUpFormValues,
} from "./auth.schemas";

export interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  signIn: (input: SignInFormValues) => Promise<AuthUser>;
  signUp: (input: SignUpFormValues) => Promise<AuthUser>;
  signOut: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
