import axios from "axios";

export interface ApiValidationDetail {
  path?: string;
  message: string;
}

interface ApiErrorResponse {
  error?: string | { message?: string; details?: ApiValidationDetail[] };
  message?: string;
}

export function getApiValidationDetails(
  error: unknown,
): ApiValidationDetail[] {
  if (!axios.isAxiosError<ApiErrorResponse>(error)) {
    return [];
  }

  const apiError = error.response?.data?.error;
  if (!apiError || typeof apiError !== "object") {
    return [];
  }

  return apiError.details ?? [];
}

export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const response = error.response?.data;
    if (response?.error && typeof response.error === "object") {
      const firstDetail = response.error.details?.[0];
      if (firstDetail) {
        return firstDetail.path
          ? `${firstDetail.path}: ${firstDetail.message}`
          : firstDetail.message;
      }

      if (response.error.message) {
        return response.error.message;
      }
    }

    if (typeof response?.error === "string") {
      return response.error;
    }

    if (response?.message) {
      return response.message;
    }

    if (error.code === "ECONNABORTED") {
      return "The request timed out. Please try again.";
    }

    if (!error.response) {
      return "Could not reach the API. Check that the backend is running.";
    }

    return `Request failed with status ${error.response.status}.`;
  }

  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}
