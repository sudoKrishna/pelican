import * as Notifications from "expo-notifications";

export async function scheduleRoutineReminders(title: string): Promise<boolean> {
  try {
    const permission = await Notifications.requestPermissionsAsync();
    if (!permission.granted) {
      return false;
    }
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Pelican routine",
        body: title,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 8,
        minute: 0,
      },
    });
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Pelican routine",
        body: title,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 21,
        minute: 0,
      },
    });
    return true;
  } catch {
    return false;
  }
}
