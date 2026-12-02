import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { TAB_BAR_SPACE } from './Screen';
import { Text } from './Text';

const ToastContext = createContext<(message: string) => void>(() => {});

/** Pesan singkat di atas menu bawah, hilang sendiri setelah 2,8 detik. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((m: string) => {
    if (timer.current) clearTimeout(timer.current);
    setMessage(m);
    timer.current = setTimeout(() => setMessage(null), 2800);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {message ? (
        <View pointerEvents="none" className="absolute left-0 right-0 items-center" style={{ bottom: TAB_BAR_SPACE }}>
          <View className="max-w-[86%] rounded-xl bg-ink px-3.5 py-2.5" accessibilityLiveRegion="polite">
            <Text className="text-center" weight="semibold" size={13} tone="bg">
              {message}
            </Text>
          </View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
