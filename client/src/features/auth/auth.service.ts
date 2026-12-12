import apiClient from "../../api/apiClient";
import type {
  AuthTokens,
  AuthUser,
} from "./auth.types";
import type {
  SignInFormValues,
  SignUpFormValues,
} from "./auth.schemas";

interface ApiResponse<T> {
  success: true;
  data: T;
}

interface UserResponse {
  user: AuthUser;
}

interface SignInResponse extends UserResponse, AuthTokens {}

export const authService = {
  async signUp(input: SignUpFormValues): Promise<AuthUser> {
    const response = await apiClient.post<ApiResponse<UserResponse>>(
      "/auth/signup",
      input,
    );
    return response.data.data.user;
  },

  async signIn(input: SignInFormValues): Promise<SignInResponse> {
    const response = await apiClient.post<ApiResponse<SignInResponse>>(
      "/auth/signin",
      input,
    );
    return response.data.data;
  },

  async getCurrentUser(): Promise<AuthUser> {
    const response = await apiClient.get<ApiResponse<UserResponse>>(
      "/auth/me",
    );

    
    return response.data.data.user;
  },
};
