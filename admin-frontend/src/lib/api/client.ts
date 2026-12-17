import axios from "axios";
import type { ApiResponse } from "@/types";
import { store } from "@/store";
import { clearLocalAuth } from "@/lib/auth/session";
import { API_BASE_URL } from "../constants";

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

apiClient.interceptors.response.use(
  (res) => res,
  (error) => {
    const data = error.response?.data as
      | { isLoginRequired?: boolean; message?: string }
      | undefined;
    if (
      error.response?.status === 401 &&
      data?.isLoginRequired &&
      typeof window !== "undefined" &&
      !window.location.pathname.startsWith("/login")
    ) {
      void clearLocalAuth(store.dispatch).finally(() => {
        window.location.replace("/login");
      });
    }
    const msg =
      data?.message || error.message || "Request failed";
    return Promise.reject(new Error(msg));
  },
);

export function extractData<T>(response: { data: ApiResponse<T> }): T {
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data as T;
}

export function extractPaginated<T>(response: { data: ApiResponse<T> }) {
  if (!response.data.success) throw new Error(response.data.message);
  return {
    data: response.data.data as T,
    pagination: response.data.pagination!,
  };
}

export default apiClient;
