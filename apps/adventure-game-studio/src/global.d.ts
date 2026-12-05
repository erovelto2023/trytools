export {};

declare global {
  interface QuestForgeGameInstance {
    destroy: () => void;
    restart: () => void;
    showTitle?: () => void;
    resize?: () => void;
    debug?: boolean;
  }

  interface QuestForgeRuntimeApi {
    mount: (canvas: HTMLCanvasElement, project: unknown, options?: unknown) => QuestForgeGameInstance;
    version: string;
  }

  interface Window {
    QuestForgeRuntime?: QuestForgeRuntimeApi;
  }
}
