"use client";

import { AppCode, AppFrame, AppStep } from "./AppFrame";
import { clickCampaigns } from "@/lib/apps";

export function ClickCampaigns() {
  return (
    <AppFrame
      app={clickCampaigns}
      steps={
        <>
          <AppStep title="1. Start the studio.">
            Double-click <span className="font-medium">ClickCampaigns.bat</span> or its desktop
            shortcut, or run <AppCode>npm start</AppCode> inside{" "}
            <span className="font-medium">{clickCampaigns.sourcePath}</span>.
          </AppStep>
          <AppStep title="2. Set the OpenRouter key.">
            Add <AppCode>OPENROUTER_API_KEY</AppCode> to <AppCode>.env</AppCode> (optionally{" "}
            <AppCode>OPENROUTER_MODEL</AppCode>). All generation goes through OpenRouter, so no local
            model server is needed. Everything still works without n8n; the built-in runner calls
            OpenRouter directly.
          </AppStep>
          <AppStep title="3. Come back here.">
            The studio answers on <AppCode>http://127.0.0.1:4000</AppCode> — press{" "}
            <span className="font-medium">Retry connection</span> and it loads in this page.
          </AppStep>
        </>
      }
    />
  );
}
