import axios from "axios";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { getApiErrorMessage } from "../../api/getApiErrorMessage";
import { AuthContext } from "./auth-context";
import type { AuthUser } from "./auth.types";
import type {
  SignInFormValues,
  SignUpFormValues,
} from "./auth.schemas";
import { authService } from "./auth.service";
import {
  clearAuthToken,
  getAuthToken,
  setAuthToken,
} from "./tokenStorage";

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      if (!getAuthToken()) {
        if (isMounted) {
          setIsLoading(false);
        }
        return;
      }

      try {
        const currentUser = await authService.getCurrentUser();
        if (isMounted) {
          setUser(currentUser);
        }
      } catch (error: unknown) {
        if (axios.isAxiosError(error) && error.response?.status === 401) {
          clearAuthToken();
        }
        if (isMounted) {
          setUser(null);
          toast.error(getApiErrorMessage(error));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void restoreSession();
    return () => {
      isMounted = false;
    };
  }, []);

  const signIn = useCallback(async (input: SignInFormValues) => {
    const result = await authService.signIn(input);
    setAuthToken(result.token);
    setUser(result.user);
    return result.user;
  }, []);

  const signUp = useCallback((input: SignUpFormValues) => {
    return authService.signUp(input);
  }, []);

  const signOut = useCallback(() => {
    clearAuthToken();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, isLoading, signIn, signUp, signOut }),
    [user, isLoading, signIn, signUp, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
