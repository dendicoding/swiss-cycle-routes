import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import type { RoutePoint } from "@/lib/types";

type SupabaseRuntimeEnv = {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
};

declare global {
  interface Window {
    __ENV__?: SupabaseRuntimeEnv;
  }
}

export type UserRole = "admin" | "user";

export interface UserProfile {
  uuid: string;
  role: UserRole;
  username: string;
  birth_date: string | null;
  picture: string | null;
  description: string | null;
  created_at: string;
}

export interface PathRow {
  uuid: string;
  user_uuid: string;
  start_coordinate: string;
  end_coordinate: string;
  date: string | null;
  picnic: boolean;
  hotel: boolean;
  landscape: boolean;
  created_at: string;
}

export interface PathHistoryItem {
  uuid: string;
  user_uuid: string;
  startPoint: RoutePoint;
  endPoint: RoutePoint;
  date: string;
  picnic: boolean;
  hotel: boolean;
  landscape: boolean;
  created_at: string;
}

const supabaseUrl = getEnvValue("VITE_SUPABASE_URL");
const supabaseAnonKey = getEnvValue("VITE_SUPABASE_ANON_KEY");

export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

export function isSupabaseConfigured(): boolean {
  return supabase !== null;
}

export function requireSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error("Configura VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY in .env per usare Supabase.");
  }

  return supabase;
}

export async function getSupabaseSession(): Promise<Session | null> {
  const client = requireSupabaseClient();
  const { data } = await client.auth.getSession();
  return data.session;
}

export async function signInWithEmail(email: string, password: string): Promise<Session> {
  const client = requireSupabaseClient();
  const { data, error } = await client.auth.signInWithPassword({ email, password });

  if (error) {
    throw error;
  }

  if (!data.session) {
    throw new Error("Login riuscito, ma la sessione non è disponibile. Riprova.");
  }

  return data.session;
}

export async function signUpWithEmail(email: string, password: string, username: string): Promise<Session | null> {
  const client = requireSupabaseClient();
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      data: { username },
    },
  });

  if (error) {
    throw error;
  }

  return data.session;
}

export async function signOut(): Promise<void> {
  const client = requireSupabaseClient();
  const { error } = await client.auth.signOut();

  if (error) {
    throw error;
  }
}

export async function getUserProfile(userUuid: string): Promise<UserProfile | null> {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from("users")
    .select("*")
    .eq("uuid", userUuid)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return (data as UserProfile | null) ?? null;
}

export async function listPathsForUser(userUuid: string): Promise<PathHistoryItem[]> {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from("paths")
    .select("*")
    .eq("user_uuid", userUuid)
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return (data ?? []).map(mapPathRecord);
}

export async function savePathForUser(params: {
  userUuid: string;
  startPoint: RoutePoint;
  endPoint: RoutePoint;
  picnic?: boolean;
  hotel?: boolean;
  landscape?: boolean;
}): Promise<PathHistoryItem> {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from("paths")
    .insert({
      user_uuid: params.userUuid,
      start_coordinate: serializeRoutePoint(params.startPoint),
      end_coordinate: serializeRoutePoint(params.endPoint),
      picnic: params.picnic ?? false,
      hotel: params.hotel ?? false,
      landscape: params.landscape ?? false,
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return mapPathRecord(data as PathRow);
}

export function serializeRoutePoint(point: RoutePoint): string {
  return JSON.stringify(point);
}

export function parseRoutePoint(serialized: string): RoutePoint {
  try {
    const parsed = JSON.parse(serialized) as Partial<RoutePoint>;
    if (typeof parsed.lat === "number" && typeof parsed.lng === "number") {
      return {
        lat: parsed.lat,
        lng: parsed.lng,
        label: typeof parsed.label === "string" ? parsed.label : `${parsed.lat.toFixed(4)}, ${parsed.lng.toFixed(4)}`,
      };
    }
  } catch {
    // fall through
  }

  const [latPart, lngPart] = serialized.split(",").map(part => Number.parseFloat(part.trim()));
  if (Number.isFinite(latPart) && Number.isFinite(lngPart)) {
    return {
      lat: latPart,
      lng: lngPart,
      label: `${latPart.toFixed(4)}, ${lngPart.toFixed(4)}`,
    };
  }

  throw new Error("Formato coordinata non valido.");
}

function mapPathRecord(record: PathRow): PathHistoryItem {
  return {
    uuid: record.uuid,
    user_uuid: record.user_uuid,
    startPoint: parseRoutePoint(record.start_coordinate),
    endPoint: parseRoutePoint(record.end_coordinate),
    date: record.date ?? record.created_at,
    picnic: record.picnic,
    hotel: record.hotel,
    landscape: record.landscape,
    created_at: record.created_at,
  };
}

function getEnvValue(key: keyof SupabaseRuntimeEnv): string | undefined {
  const runtimeValue = typeof window !== "undefined" ? window.__ENV__?.[key] : undefined;
  const buildTimeValue = import.meta.env[key];

  return runtimeValue?.trim() || buildTimeValue?.trim();
}