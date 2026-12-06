// Хранилище данных: облако (Supabase) или локально в браузере (демо-режим до подключения облака)
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";

export type Row = { id: string; user_id?: string; [k: string]: any };

/** Таблицы, общие для обоих пользователей */
export const SHARED_TABLES = new Set(["shopping"]);

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY_ = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const supabase: SupabaseClient | null = URL_ && KEY_ ? createClient(URL_, KEY_, { auth: { persistSession: true } }) : null;
export const MODE: "cloud" | "local" = supabase ? "cloud" : "local";

let currentUser: string | null = null;
export function setDbUser(id: string | null) {
  currentUser = id;
}

// Оповещение компонентов об изменениях таблиц
const listeners = new Set<(table: string) => void>();
function emit(table: string) {
  listeners.forEach((l) => l(table));
}

function uid(): string {
  return (crypto as any).randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// ---------- Локальное хранилище ----------
const LS = "bl:t:";
function lsRead(table: string): Row[] {
  try {
    return JSON.parse(localStorage.getItem(LS + table) || "[]");
  } catch {
    return [];
  }
}
function lsWrite(table: string, rows: Row[]) {
  localStorage.setItem(LS + table, JSON.stringify(rows));
}
function match(r: Row, filter: Record<string, any>) {
  return Object.entries(filter).every(([k, v]) => r[k] === v);
}

export async function list(table: string, filter: Record<string, any> = {}, opts: { gte?: [string, any]; lte?: [string, any]; order?: string } = {}): Promise<Row[]> {
  if (supabase) {
    let q = supabase.from(table).select("*").match(filter);
    if (opts.gte) q = q.gte(opts.gte[0], opts.gte[1]);
    if (opts.lte) q = q.lte(opts.lte[0], opts.lte[1]);
    if (opts.order) q = q.order(opts.order, { ascending: true });
    const { data, error } = await q;
    if (error) throw error;
    return (data as Row[]) || [];
  }
  let rows = lsRead(table).filter((r) => match(r, filter));
  if (!SHARED_TABLES.has(table) && table !== "profiles") rows = rows.filter((r) => r.user_id === currentUser);
  if (opts.gte) rows = rows.filter((r) => r[opts.gte![0]] >= opts.gte![1]);
  if (opts.lte) rows = rows.filter((r) => r[opts.lte![0]] <= opts.lte![1]);
  if (opts.order) rows = [...rows].sort((a, b) => (a[opts.order!] > b[opts.order!] ? 1 : -1));
  return rows;
}

export async function insert(table: string, row: Partial<Row>): Promise<Row> {
  const full: Row = { id: row.id || uid(), created_at: new Date().toISOString(), ...row } as Row;
  if (!SHARED_TABLES.has(table) && table !== "profiles" && !full.user_id) full.user_id = currentUser || undefined;
  if (supabase) {
    const { data, error } = await supabase.from(table).insert(full).select().single();
    if (error) throw error;
    emit(table);
    return data as Row;
  }
  const rows = lsRead(table);
  rows.push(full);
  lsWrite(table, rows);
  emit(table);
  return full;
}

export async function upsert(table: string, row: Row): Promise<Row> {
  // Личные таблицы: строка принадлежит текущему пользователю (иначе локальный режим её не увидит)
  if (!SHARED_TABLES.has(table) && table !== "profiles" && !row.user_id && currentUser) row = { ...row, user_id: currentUser };
  if (supabase) {
    const { data, error } = await supabase.from(table).upsert(row).select().single();
    if (error) throw error;
    emit(table);
    return data as Row;
  }
  const rows = lsRead(table);
  const i = rows.findIndex((r) => r.id === row.id);
  if (i >= 0) rows[i] = { ...rows[i], ...row };
  else rows.push({ created_at: new Date().toISOString(), ...row });
  lsWrite(table, rows);
  emit(table);
  return row;
}

export async function update(table: string, id: string, patch: Partial<Row>): Promise<void> {
  if (supabase) {
    const { error } = await supabase.from(table).update(patch).eq("id", id);
    if (error) throw error;
  } else {
    const rows = lsRead(table).map((r) => (r.id === id ? { ...r, ...patch } : r));
    lsWrite(table, rows);
  }
  emit(table);
}

export async function remove(table: string, id: string): Promise<void> {
  if (supabase) {
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) throw error;
  } else {
    lsWrite(table, lsRead(table).filter((r) => r.id !== id));
  }
  emit(table);
}

/** Чтение таблицы с автообновлением при изменениях */
export function useTable(table: string, filter: Record<string, any> = {}, opts: { gte?: [string, any]; lte?: [string, any]; order?: string } = {}) {
  const key = JSON.stringify([table, filter, opts, currentUser]);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    try {
      setRows(await list(table, filter, opts));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    load();
    const l = (t: string) => t === table && load();
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, [load, table]);
  return { rows, loading, reload: load };
}

/** Выгрузка всех своих данных в файл (резервная копия) */
export async function exportAll(): Promise<Record<string, Row[]>> {
  const tables = ["profiles", "diary", "water", "body", "workout_log", "supplements", "supp_log", "custom_foods", "shopping"];
  const res: Record<string, Row[]> = {};
  for (const t of tables) res[t] = await list(t, t === "profiles" && currentUser ? { id: currentUser } : {});
  return res;
}
