import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.seranex.chat",
  appName: "Calculator",
  webDir: "out",
  server: {
    url: "https://chat.seranex.lk",
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
