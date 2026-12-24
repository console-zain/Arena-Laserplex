"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { emptyDemoChanges, type DemoChanges } from "@/lib/browser-demo";
import { demoChannelName, readDemoChanges, updateDemoChanges } from "@/lib/browser-demo-store";

const DemoStoreContext = createContext<{
  changes: DemoChanges;
  ready: boolean;
  storageError: boolean;
  save: (update: (changes: DemoChanges) => DemoChanges) => Promise<void>;
} | null>(null);

export function DemoStoreProvider({ children }: { children: ReactNode }) {
  const [changes, setChanges] = useState(emptyDemoChanges);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const channel = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    let mounted = true;
    async function sync() {
      try {
        const stored = await readDemoChanges();
        if (mounted) {
          setChanges(stored);
          setReady(true);
        }
      } catch {
        if (mounted) setStorageError(true);
      }
    }

    void sync();
    if (typeof BroadcastChannel !== "undefined") {
      channel.current = new BroadcastChannel(demoChannelName);
      channel.current.onmessage = sync;
    }
    return () => {
      mounted = false;
      channel.current?.close();
      channel.current = null;
    };
  }, []);

  async function save(update: (data: DemoChanges) => DemoChanges) {
    setChanges(await updateDemoChanges(update));
    channel.current?.postMessage("updated");
  }

  return (
    <DemoStoreContext.Provider value={{ changes, ready, storageError, save }}>
      {children}
    </DemoStoreContext.Provider>
  );
}

export function useDemoStore() {
  const context = useContext(DemoStoreContext);
  if (!context) throw new Error("The portfolio demo store is unavailable.");
  return context;
}
