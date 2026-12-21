export interface UpdateResult {
  updated: boolean;
  message: string;
}

/**
 * Checks for a new service worker / app version, clears outdated caches
 * (preserving all user data in localStorage), and reloads the application.
 */
export async function checkAndApplyAppUpdate(): Promise<UpdateResult> {
  if (typeof navigator === 'undefined') {
    return { updated: false, message: 'Оновлення недоступне у цьому середовищі.' };
  }

  if (!navigator.onLine) {
    return {
      updated: false,
      message: 'Немає підключення до інтернету. Перевірте мережу та спробуйте ще раз.',
    };
  }

  try {
    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update().catch(() => {});
          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
        }
      } catch {}
    }

    if ('caches' in window) {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      } catch {}
    }

    // Small delay so SW activation/cache cleanup finishes before reload
    window.setTimeout(() => {
      window.location.reload();
    }, 350);

    return {
      updated: true,
      message: 'Оновлення завантажено! Перезавантажуємо програму...',
    };
  } catch {
    return {
      updated: false,
      message: 'Не вдалося перевірити оновлення. Спробуйте пізніше.',
    };
  }
}
