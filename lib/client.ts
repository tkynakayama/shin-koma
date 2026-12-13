import { createClient } from "@supabase/supabase-js";
import type { Match } from "./play";
import type { Prefs } from "./settings";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const auth = url && anon ? createClient(url, anon) : null;
export type RoomView = {
  code: string;
  rev: number;
  seat: 0 | 1;
  waiting: boolean;
  mode: number;
  expires: number;
  match: Match;
  now: number;
};
export type Account = {
  pieces: { id: string; skill: number; source?: string }[];
  settings: Prefs | null;
  rev: number;
  records?: Match[];
  active?: string;
};
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  action: string,
  data: object = {},
  expectedUser?: string,
): Promise<T> {
  const session = (await auth?.auth.getSession())?.data.session;
  if (expectedUser && session?.user.id !== expectedUser)
    throw new ApiError(
      401,
      "ログイン状態が変わりました。再読み込みしてください。",
    );
  const token = session?.access_token;
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch("/api/game", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: JSON.stringify({ action, ...data }),
    });
    if (!res.ok)
      throw new ApiError(
        res.status,
        (await res.json().catch(() => null))?.error ||
          "接続できません。もう一度お試しください。",
      );
    return await res.json();
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, "通信が途切れました。接続を確認してください。");
  } finally {
    clearTimeout(timer);
  }
}
