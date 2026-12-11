import apiClient from "../../api/apiClient";
import type {
  EventListResult,
  EventListFilters,
  EventRecord,
  EventUpdatePayload,
  EventWritePayload,
} from "./event.types";

interface ApiResponse<T> {
  success: true;
  data: T;
}

interface EventResponse {
  event: EventRecord;
}

export const eventService = {
  async list(
    page: number,
    limit: number,
    filters: EventListFilters = {},
    signal?: AbortSignal,
  ): Promise<EventListResult> {
    const response = await apiClient.get<ApiResponse<EventListResult>>(
      "/events",
      {
        params: { page, limit, ...filters },
        signal,
      },
    );
    return response.data.data;
  },

  async getById(id: string, signal?: AbortSignal): Promise<EventRecord> {
    const response = await apiClient.get<ApiResponse<EventResponse>>(
      `/events/${id}`,
      { signal },
    );
    return response.data.data.event;
  },

  async create(payload: EventWritePayload): Promise<EventRecord> {
    const response = await apiClient.post<ApiResponse<EventResponse>>(
      "/events",
      payload,
    );
    return response.data.data.event;
  },

  async update(
    id: string,
    payload: EventUpdatePayload,
  ): Promise<EventRecord> {
    const response = await apiClient.patch<ApiResponse<EventResponse>>(
      `/events/${id}`,
      payload,
    );
    return response.data.data.event;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/events/${id}`);
  },
};
