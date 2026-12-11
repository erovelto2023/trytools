"use client";

import { AppCode, AppFrame, AppStep } from "./AppFrame";
import { campaignLane } from "@/lib/apps";

export function CampaignLane() {
  return (
    <AppFrame
      app={campaignLane}
      tokenPath="/api/account/app-token"
      steps={
        <>
          <AppStep title="1. CampaignLane runs on this site.">
            The site serves it at <AppCode>/campaignlane</AppCode>, so no other server has to run and
            there is nothing to install.
          </AppStep>
          <AppStep title="2. To change the studio,">
            edit the files in <span className="font-medium">{campaignLane.sourcePath}</span> and
            reload this page.
          </AppStep>
          <AppStep title="3. To use the AI specialists,">
            set <AppCode>OPENROUTER_API_KEY</AppCode> in the site environment. All generation goes
            through OpenRouter.
          </AppStep>
        </>
      }
    />
  );
}
