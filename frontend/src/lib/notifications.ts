import api from "./api";

export type NotificationKind =
  | "account_created"
  | "password_changed"
  | "profile_updated"
  | "analysis_complete"
  | "analysis_inconclusive"
  | "analysis_failed"
  | "system";

export type NotificationPriority = "low" | "normal" | "high";

export type Notification = {
  id: number;
  kind: NotificationKind;
  priority: NotificationPriority;
  title: string;
  body: string;
  link: string;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
};

export async function fetchNotifications(opts?: {
  unread?: boolean;
}): Promise<Notification[]> {
  const params = opts?.unread ? { unread: "true" } : undefined;
  const { data } = await api.get("/notifications/", { params });
  return data.results ?? data;
}

export async function fetchUnreadCount(): Promise<number> {
  const { data } = await api.get("/notifications/unread-count/");
  return data.unread ?? 0;
}

export async function markNotificationRead(id: number): Promise<Notification> {
  const { data } = await api.post(`/notifications/${id}/read/`);
  return data;
}

export async function markNotificationUnread(id: number): Promise<Notification> {
  const { data } = await api.post(`/notifications/${id}/unread/`);
  return data;
}

export async function markAllNotificationsRead(): Promise<number> {
  const { data } = await api.post("/notifications/mark-all-read/");
  return data.marked ?? 0;
}

export async function clearReadNotifications(): Promise<number> {
  const { data } = await api.post("/notifications/clear-read/");
  return data.deleted ?? 0;
}