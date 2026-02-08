import { useState, useEffect, useCallback } from "react";

export const usePushNotifications = () => {
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [isSupported, setIsSupported] = useState(false);

  useEffect(() => {
    if ("Notification" in window) {
      setIsSupported(true);
      setPermission(Notification.permission);
    }
  }, []);

  const requestPermission = useCallback(async () => {
    if (!isSupported) return false;
    
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      return result === "granted";
    } catch (error) {
      console.error("Error requesting notification permission:", error);
      return false;
    }
  }, [isSupported]);

  const sendNotification = useCallback((title: string, options?: NotificationOptions) => {
    if (!isSupported || permission !== "granted") {
      return null;
    }

    try {
      const notification = new Notification(title, {
        icon: "/favicon.ico",
        badge: "/favicon.ico",
        ...options,
      });

      // Auto-close after 5 seconds
      setTimeout(() => notification.close(), 5000);

      return notification;
    } catch (error) {
      console.error("Error sending notification:", error);
      return null;
    }
  }, [isSupported, permission]);

  const notifyGenerationComplete = useCallback((personaName: string, templateName: string) => {
    return sendNotification("🎬 Video Ready!", {
      body: `Your video with ${personaName} using "${templateName}" is ready to download.`,
      tag: "generation-complete",
      requireInteraction: true,
    });
  }, [sendNotification]);

  const notifyGenerationFailed = useCallback((error: string) => {
    return sendNotification("❌ Generation Failed", {
      body: error || "An error occurred during video generation.",
      tag: "generation-failed",
    });
  }, [sendNotification]);

  return {
    isSupported,
    permission,
    requestPermission,
    sendNotification,
    notifyGenerationComplete,
    notifyGenerationFailed,
  };
};
