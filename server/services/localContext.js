import { demoStore } from "../lib/demoStore.js";
import { getUser, userId } from "./profile.js";
import { buildStyleMemory } from "./aiEngine.js";
export function getContext() {
  const user = getUser(),
    wardrobe = demoStore.list("wardrobe_items", userId),
    history = demoStore
      .list("outfit_history", userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    user,
    wardrobe,
    history,
    memory: buildStyleMemory(userId, wardrobe, history, user.profile),
  };
}
export function addHistory(entry) {
  return demoStore.insert("outfit_history", {
    ...entry,
    id: crypto.randomUUID(),
    user_id: userId,
    createdAt: new Date().toISOString(),
  })[0];
}
