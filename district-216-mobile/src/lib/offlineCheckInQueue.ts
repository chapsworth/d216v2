import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "../api/supabase";

const KEY = "d216.offline_check_ins.v1";

export type QueuedCheckIn = {
  event_id: string;
  user_email: string;
  user_name: string;
  check_in_method: string;
  check_in_time: string; // ISO
  rsvp_id?: string | null;
  queued_at: string; // ISO
};

async function readAll(): Promise<QueuedCheckIn[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as QueuedCheckIn[]) : [];
  } catch {
    return [];
  }
}

async function writeAll(items: QueuedCheckIn[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(items));
}

export async function enqueueCheckIn(
  item: Omit<QueuedCheckIn, "queued_at">
): Promise<void> {
  const all = await readAll();
  all.push({ ...item, queued_at: new Date().toISOString() });
  await writeAll(all);
}

export async function getQueueSize(): Promise<number> {
  return (await readAll()).length;
}

export async function listQueue(): Promise<QueuedCheckIn[]> {
  return readAll();
}

/**
 * Attempt to flush all queued check-ins to Supabase.
 * Returns counts. Items that fail are kept in the queue for the next attempt.
 * Items that succeed (or fail with a non-network "duplicate" error) are removed.
 */
export async function drainQueue(): Promise<{ sent: number; failed: number; remaining: number }> {
  const all = await readAll();
  if (all.length === 0) return { sent: 0, failed: 0, remaining: 0 };

  const remaining: QueuedCheckIn[] = [];
  let sent = 0;
  let failed = 0;

  for (const item of all) {
    try {
      const { error } = await supabase.from("event_check_ins").insert({
        event_id: item.event_id,
        user_email: item.user_email,
        user_name: item.user_name,
        check_in_method: item.check_in_method,
        check_in_time: item.check_in_time,
      });
      if (error) {
        const msg = String(error.message || "").toLowerCase();
        // Permanent failures we should drop (avoid forever-stuck queue).
        if (
          msg.includes("duplicate") ||
          msg.includes("violates unique") ||
          msg.includes("foreign key")
        ) {
          failed += 1; // dropped
          continue;
        }
        remaining.push(item);
        continue;
      }
      if (item.rsvp_id) {
        await supabase.from("rsvps").update({ status: "checked_in" }).eq("id", item.rsvp_id);
      }
      sent += 1;
    } catch {
      remaining.push(item);
    }
  }

  await writeAll(remaining);
  return { sent, failed, remaining: remaining.length };
}
