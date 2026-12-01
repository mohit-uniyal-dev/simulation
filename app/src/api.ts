import type {
  CharacterDraftResponse,
  CharacterResponse,
  ChooseDecisionResponse,
  CreateCharacterRequest,
  CreateNudgeResponse,
  NeedKey,
  DemoPreset,
  HealthResponse,
  LifeStory,
  NowResponse,
  ObituaryResponse,
  Profession,
  RecapResponse,
  TimelineResponse,
  User,
} from "@sim/shared";

/**
 * Where the API lives. EXPO_PUBLIC_API_URL is read at build time: set it to the deployed
 * backend when building for the web (see DEPLOY.md), or to your machine's LAN address
 * when testing on a phone. Without it the app talks to a server on this machine.
 */
const BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000").replace(/\/+$/, "");

/**
 * A random id for this browser or phone, kept in local storage, so each tester gets
 * their own character. It identifies a device, not a person, and is not a login.
 */
const DEVICE_KEY = "life-sim-device-id";
let memoryDeviceId: string | null = null;
function deviceId(): string {
  const fresh = () =>
    globalThis.crypto?.randomUUID?.() ?? `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  try {
    const storage = (globalThis as { localStorage?: Storage }).localStorage;
    if (storage) {
      let id = storage.getItem(DEVICE_KEY);
      if (!id) {
        id = fresh();
        storage.setItem(DEVICE_KEY, id);
      }
      return id;
    }
  } catch {
    // Storage can be blocked (private browsing); fall through to an id that lasts for this session.
  }
  memoryDeviceId ??= fresh();
  return memoryDeviceId;
}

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
      headers: {
        "x-device-id": deviceId(),
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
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
  health: () => request<HealthResponse>("GET", "/health"),
  session: () => request<{ token: string; user: User }>("POST", "/auth/session"),
  /** Demo servers only: replaces this device's life with a ready-made one. */
  demoPreset: (preset: DemoPreset, locale: string, profession: Profession, gender: "female" | "male") =>
    request<CharacterDraftResponse>("POST", "/dev/demo-preset", { preset, locale, profession, gender }),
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
  readNotifications: (ids: string[]) => request<{ read: number }>("POST", "/notifications/read", { ids }),
  /** Full-version hook: lets the server reach this device with push notifications. */
  registerPushToken: (token: string, platform: "ios" | "android" | "web") =>
    request<{ ok: boolean }>("POST", "/devices/push-token", { token, platform }),
  /** One small thing done right now for a need that is running low. */
  nudge: (id: string, need: NeedKey) => request<CreateNudgeResponse>("POST", `/characters/${id}/nudges`, { need }),
  /** Takes an offered trait to heart, or sets it aside for good. */
  answerTrait: (id: string, key: string, accept: boolean) => request<{ traits: string[] }>("POST", `/characters/${id}/traits`, { key, accept }),
  /** Ends this life early; the device is then free to start a new one. */
  abandon: (id: string) => request<CharacterResponse>("POST", `/characters/${id}/abandon`),
  pause: (id: string) => request<CharacterResponse>("POST", `/characters/${id}/pause`),
  resume: (id: string) => request<CharacterResponse>("POST", `/characters/${id}/resume`),
  setMoney: (id: string, money: number) => request<{ ok: boolean }>("POST", `/dev/characters/${id}/money`, { money }),
  timeTravel: (id: string, realMinutes: number) =>
    request<CharacterResponse>("POST", `/dev/characters/${id}/time-travel`, { realMinutes }),
};
