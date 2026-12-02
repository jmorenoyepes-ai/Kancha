// Comunicación con la app móvil cuando la web corre dentro de ella (WebView de react-native-webview)

/** Cookie que marca que esta web se está viendo dentro de la app (la pone /api/v1/embed) */
export const EMBED_COOKIE = "kancha_embed";

export type AppMessage =
  | { type: "ready" }
  | { type: "close" }
  | { type: "login" }
  | { type: "event"; game: string; event: string }
  | { type: "finish"; game: string; score: number; coupon?: { code: string; percent: number } | null };

/** true si la página está dentro de la app (el layout marca <html data-embed="1">) */
export const inApp = () => typeof document !== "undefined" && document.documentElement.dataset.embed === "1";

export function toApp(msg: AppMessage) {
  const w = window as unknown as { ReactNativeWebView?: { postMessage: (s: string) => void } };
  w.ReactNativeWebView?.postMessage(JSON.stringify(msg));
}
