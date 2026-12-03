export function parseHiddenIds(raw: string): { ids: string[]; valid: boolean } {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every((id) => typeof id === "string")) {
      return { ids: parsed, valid: true };
    }
  } catch {
    // The caller reports invalid or unavailable browser storage.
  }
  return { ids: [], valid: false };
}

export function paginateVisible<T extends { id: string }>(records: T[], hidden: string[], page: number) {
  const hiddenIds = new Set(hidden);
  const visible = records.filter((record) => !hiddenIds.has(record.id));
  const totalPages = Math.max(1, Math.ceil(visible.length / 3));
  const currentPage = Math.max(0, Math.min(page, totalPages - 1));
  return {
    items: visible.slice(currentPage * 3, currentPage * 3 + 3),
    visibleCount: visible.length,
    hiddenCount: records.length - visible.length,
    page: currentPage,
    totalPages,
  };
}
