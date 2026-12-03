"use client";

import { useState, useSyncExternalStore } from "react";
import { useLanguage } from "@/components/language";
import { paginateVisible, parseHiddenIds } from "@/lib/paged-list";

const empty = "[]";
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("hidden-list-changed", callback);
  return () => { window.removeEventListener("storage", callback); window.removeEventListener("hidden-list-changed", callback); };
}

export function usePagedList<T extends { id: string }>(key: string, records: T[]) {
  const [page, setPage] = useState(0);
  const [error, setError] = useState(false);
  const storageKey = `pharmacy-hidden-${key}`;
  const raw = useSyncExternalStore(subscribe, () => {
    try { return localStorage.getItem(storageKey) || empty; } catch { return "unavailable"; }
  }, () => empty);
  const { ids: hidden, valid } = parseHiddenIds(raw);
  const list = paginateVisible(records, hidden, page);
  function save(ids: string[]) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(ids));
      window.dispatchEvent(new Event("hidden-list-changed"));
      setError(false);
    } catch { setError(true); }
  }
  return {
    ...list,
    previous: () => setPage(Math.max(0, list.page - 1)),
    next: () => setPage(Math.min(list.totalPages - 1, list.page + 1)),
    hide: (id: string) => save([...new Set([...hidden, id])]),
    clear: () => save([...new Set([...hidden, ...records.map((record) => record.id)])]),
    restore: () => { save([]); setPage(0); },
    storageError: error || !valid,
  };
}

export function ListControls({ list }: { list: ReturnType<typeof usePagedList> }) {
  const { t } = useLanguage();
  return <div className="list-controls">
    <div className="list-paging"><button type="button" onClick={list.previous} disabled={list.page === 0}>{t("Previous")}</button><span>{t("Page")} {list.page + 1} / {list.totalPages}</span><button type="button" onClick={list.next} disabled={list.page + 1 >= list.totalPages}>{t("Next")}</button></div>
    <div className="list-actions">{list.visibleCount > 0 && <button type="button" onClick={list.clear}>{t("Clear list")}</button>}{list.hiddenCount > 0 && <button type="button" onClick={list.restore}>{t("Restore hidden")} ({list.hiddenCount})</button>}</div>
    {list.storageError && <p role="alert">{t("Browser storage is unavailable. Records could not be hidden.")}</p>}
  </div>;
}
