import type {
  CharacterDraftResponse,
  ChooseDecisionResponse,
  ObituaryResponse,
  RecapResponse,
  CharacterResponse,
  CreateCharacterRequest,
  LifeStory,
  NowResponse,
  TimelineResponse,
  User,
} from "@sim/shared";

/**
 * Where the API lives. Set EXPO_PUBLIC_API_URL to override, for example to
 * http://10.0.2.2:3000 on the Android emulator or your machine's LAN address on a phone.
 */
const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "network", `Could not reach the server at ${BASE_URL}`);
  }
  if (res.status === 204) return null as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(
      res.status,
      data?.error?.code ?? "unknown",
      data?.error?.message ?? `Request failed (${res.status})`,
    );
  }
  return data as T;
}

export const api = {
  session: () => request<{ token: string; user: User }>("POST", "/auth/session"),
  createCharacter: (body: Omit<CreateCharacterRequest, "startAgeYears"> & { startAgeYears?: number }) =>
    request<CharacterDraftResponse>("POST", "/characters", body),
  character: (id: string) => request<CharacterDraftResponse>("GET", `/characters/${id}`),
  reroll: (id: string) =>
    request<{ lifeStory: LifeStory; rerollsLeft: number }>("POST", `/characters/${id}/reroll`),
  confirm: (id: string) => request<CharacterResponse>("POST", `/characters/${id}/confirm`),
  now: (id: string) => request<NowResponse>("GET", `/characters/${id}/now`),
  timeline: (id: string, beforeSimMinutes?: number) =>
    request<TimelineResponse>(
      "GET",
      `/characters/${id}/timeline?limit=30${beforeSimMinutes === undefined ? "" : `&beforeSimMinutes=${beforeSimMinutes}`}`,
    ),
  choose: (decisionId: string, optionId: string) =>
    request<ChooseDecisionResponse>("POST", `/decisions/${decisionId}/choose`, { optionId }),
  /** Null when there is nothing to recap. */
  recap: (id: string) => request<RecapResponse | null>("GET", `/characters/${id}/recap`),
  obituary: (id: string) => request<ObituaryResponse>("GET", `/characters/${id}/obituary`),
  pause: (id: string) => request<CharacterResponse>("POST", `/characters/${id}/pause`),
  resume: (id: string) => request<CharacterResponse>("POST", `/characters/${id}/resume`),
  timeTravel: (id: string, realMinutes: number) =>
    request<CharacterResponse>("POST", `/dev/characters/${id}/time-travel`, { realMinutes }),
};
