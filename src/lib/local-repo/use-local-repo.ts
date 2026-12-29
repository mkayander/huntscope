"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";

import { useHasMounted } from "~/hooks/use-has-mounted";
import { DIRECTORY_PICKER_ID } from "~/lib/local-repo/constants";
import {
  supportsDirectoryPicker,
  supportsFileSystemObserver,
} from "~/lib/local-repo/file-system-types";
import { registerLaunchConsumer } from "~/lib/local-repo/launch-handler";
import { watchDirectory } from "~/lib/local-repo/observer";
import {
  ensureReadPermission,
  readLaunchedFilePreview,
  readLocalRepoPreview,
  type LocalRepoPreview,
} from "~/lib/local-repo/reader";
import {
  clearAllLocalRepoHandles,
  clearLaunchedFileHandle,
  loadDirectoryHandle,
  loadLaunchedFileHandle,
  loadLocalRepoSessionId,
  saveDirectoryHandle,
  saveLaunchedFileHandle,
} from "~/lib/local-repo/storage";
import { isInstalledPwa } from "~/lib/pwa/environment";

type LocalRepoState =
  | { status: "loading" }
  | { status: "unsupported" }
  | { status: "idle" }
  | { status: "connected"; preview: LocalRepoPreview }
  | { status: "permission-required"; directoryName: string }
  | { status: "error"; message: string };

type UseLocalRepoOptions = {
  onConnected?: () => void;
};

export function useLocalRepo(options: UseLocalRepoOptions = {}) {
  const { onConnected } = options;
  const queryClient = useQueryClient();
  const refreshData = useCallback(() => {
    // The preview and full dashboard have separate caches. Refresh both on
    // user requests and observed disk changes, even for pipeline-only edits.
    void queryClient.invalidateQueries({ queryKey: ["local-career-ops"] });
  }, [queryClient]);
  const hasMounted = useHasMounted();
  const [state, setState] = useState<LocalRepoState>({ status: "loading" });
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [watchingDisk, setWatchingDisk] = useState(false);
  const [installedPwa, setInstalledPwa] = useState(false);
  const [directoryHandle, setDirectoryHandle] =
    useState<FileSystemDirectoryHandle | null>(null);
  const [launchedFileHandle, setLaunchedFileHandle] =
    useState<FileSystemFileHandle | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);

  const refreshDirectory = useCallback(
    async (handle: FileSystemDirectoryHandle): Promise<boolean> => {
      setIsRefreshing(true);

      try {
        const hasPermission = await ensureReadPermission(handle);

        if (!hasPermission) {
          setState({
            status: "permission-required",
            directoryName: handle.name,
          });
          return false;
        }

        const preview = await readLocalRepoPreview(handle);
        setDirectoryHandle(handle);
        setLaunchedFileHandle(null);
        setState({ status: "connected", preview });
        return true;
      } catch (error) {
        setState({
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "Could not read the selected folder.",
        });
        return false;
      } finally {
        setIsRefreshing(false);
      }
    },
    [],
  );

  const refreshLaunchedFile = useCallback(
    async (handle: FileSystemFileHandle): Promise<boolean> => {
      setIsRefreshing(true);

      try {
        const preview = await readLaunchedFilePreview(handle);
        setLaunchedFileHandle(handle);
        setDirectoryHandle(null);
        setState({ status: "connected", preview });
        return true;
      } catch (error) {
        setState({
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "Could not read the launched file.",
        });
        return false;
      } finally {
        setIsRefreshing(false);
      }
    },
    [],
  );

  const restore = useCallback(async () => {
    setInstalledPwa(isInstalledPwa());
    const storedSessionId = await loadLocalRepoSessionId();
    setSessionId(storedSessionId);

    const launchedFile = await loadLaunchedFileHandle();

    if (launchedFile) {
      await refreshLaunchedFile(launchedFile);
      return;
    }

    if (!supportsDirectoryPicker()) {
      setState({ status: "unsupported" });
      return;
    }

    const directory = await loadDirectoryHandle();

    if (directory) {
      await refreshDirectory(directory);
      return;
    }

    setState({ status: "idle" });
  }, [refreshDirectory, refreshLaunchedFile]);

  useEffect(() => {
    if (!hasMounted) {
      return;
    }

    void restore();
  }, [hasMounted, restore]);

  useEffect(() => {
    registerLaunchConsumer((files) => {
      const fileHandle = files[0];

      if (!fileHandle) {
        return;
      }

      void (async () => {
        await clearAllLocalRepoHandles();
        const newSessionId = await saveLaunchedFileHandle(fileHandle);
        setState({ status: "loading" });
        setSessionId(newSessionId);
        const connected = await refreshLaunchedFile(fileHandle);

        if (connected) {
          onConnected?.();
        }
      })();
    });
  }, [onConnected, refreshLaunchedFile]);

  useEffect(() => {
    if (
      !directoryHandle ||
      state.status !== "connected" ||
      state.preview.source !== "directory"
    ) {
      setWatchingDisk(false);
      return;
    }

    let refreshTimeout: ReturnType<typeof setTimeout> | undefined;

    const stopWatching = watchDirectory(directoryHandle, () => {
      if (refreshTimeout) {
        clearTimeout(refreshTimeout);
      }

      refreshTimeout = setTimeout(() => {
        void refreshDirectory(directoryHandle).then((ok) => {
          if (ok) refreshData();
        });
      }, 500);
    });

    setWatchingDisk(supportsFileSystemObserver());

    return () => {
      if (refreshTimeout) {
        clearTimeout(refreshTimeout);
      }

      stopWatching();
    };
  }, [directoryHandle, refreshDirectory, refreshData, state]);

  const pickDirectory = useCallback(async () => {
    if (!supportsDirectoryPicker()) {
      setState({ status: "unsupported" });
      return;
    }

    try {
      const picker = window.showDirectoryPicker;

      if (!picker) {
        setState({ status: "unsupported" });
        return;
      }

      const handle = await picker({
        id: DIRECTORY_PICKER_ID,
        mode: "read",
      });

      await clearLaunchedFileHandle();
      const newSessionId = await saveDirectoryHandle(handle);
      // A new session must never fetch with the previous directory's handle.
      setState({ status: "loading" });
      setSessionId(newSessionId);
      const connected = await refreshDirectory(handle);

      if (connected) {
        onConnected?.();
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      setState({
        status: "error",
        message:
          error instanceof Error ? error.message : "Could not open the folder.",
      });
    }
  }, [onConnected, refreshDirectory]);

  const reconnect = useCallback(async () => {
    if (launchedFileHandle) {
      if (await refreshLaunchedFile(launchedFileHandle)) refreshData();
      return;
    }

    const handle = directoryHandle ?? (await loadDirectoryHandle());

    if (!handle) {
      setState({ status: "idle" });
      return;
    }

    if (await refreshDirectory(handle)) refreshData();
  }, [
    refreshData,
    directoryHandle,
    launchedFileHandle,
    refreshDirectory,
    refreshLaunchedFile,
  ]);

  const disconnect = useCallback(async () => {
    await clearAllLocalRepoHandles();
    setDirectoryHandle(null);
    setLaunchedFileHandle(null);
    setSessionId(null);
    setState({ status: "idle" });
  }, []);

  return {
    state,
    isRefreshing,
    watchingDisk,
    installedPwa,
    directoryHandle,
    launchedFileHandle,
    sessionId,
    pickDirectory,
    refresh: reconnect,
    disconnect,
  };
}
