"use client";

import { AppCode, AppFrame, AppStep } from "./AppFrame";
import { campaignLane } from "@/lib/apps";

/** Address without the scheme, so it reads well in a sentence. */
const hostedAddress = campaignLane.origin.replace(/^https?:\/\//, "");

export function CampaignLane() {
  return (
    <AppFrame
      app={campaignLane}
      tokenPath="/api/account/app-token"
      steps={
        campaignLane.local ? (
          <>
            <AppStep title="1. Start the studio.">
              Double-click <span className="font-medium">CampaignLane.bat</span> or its desktop
              shortcut, or run <AppCode>npm start</AppCode> inside{" "}
              <span className="font-medium">{campaignLane.sourcePath}</span>.
            </AppStep>
            <AppStep title="2. Set the OpenRouter key.">
              Add <AppCode>OPENROUTER_API_KEY</AppCode> to <AppCode>.env</AppCode> (optionally{" "}
              <AppCode>OPENROUTER_MODEL</AppCode>). All generation goes through OpenRouter, so no
              local model server is needed. Everything still works without n8n; the built-in runner
              calls OpenRouter directly.
            </AppStep>
            <AppStep title="3. Come back here.">
              The studio answers on <AppCode>{campaignLane.origin}</AppCode> — press{" "}
              <span className="font-medium">Retry connection</span> and it loads in this page.
            </AppStep>
          </>
        ) : (
          <>
            <AppStep title="1. Check the studio server.">
              CampaignLane runs on its own server at <AppCode>{hostedAddress}</AppCode>. That server
              must be started with an explicit <AppCode>PORT</AppCode>, and restarted after a
              deploy. You can also open it in a new tab with{" "}
              <span className="font-medium">Open anyway</span>.
            </AppStep>
            <AppStep title="2. Set the OpenRouter key on that server.">
              Add <AppCode>OPENROUTER_API_KEY</AppCode> (and, if you want another model,{" "}
              <AppCode>OPENROUTER_MODEL</AppCode>) to the server's <AppCode>.env</AppCode>. All
              generation goes through OpenRouter, so no local model server is needed.
            </AppStep>
            <AppStep title="3. Press Retry connection.">
              When the server answers, the studio loads inside this page. The page must use HTTPS,
              because a browser blocks an HTTPS page that loads an HTTP app.
            </AppStep>
          </>
        )
      }
    />
  );
}
