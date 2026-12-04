import { useNavigate } from "@tanstack/react-router";

export type RecordWindowPath = "/admin/course/new" | "/admin/class/new";

/** Opens a blank record screen. It opens in this tab: a second browser window would start the whole app again and could overwrite changes made here. */
export function useRecordWindow() {
  const nav = useNavigate();
  return (to: RecordWindowPath, search?: Record<string, string>) => { void nav({ to, search: (search ?? {}) as never }); };
}
