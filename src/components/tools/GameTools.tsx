"use client";

import { AppCode, AppFrame, AppStep } from "./AppFrame";
import { adventureStudio } from "@/lib/apps";

export function AdventureGameStudio() {
  return (
    <AppFrame
      app={adventureStudio}
      steps={
        <>
          <AppStep title="1. Start the studio.">
            Run <AppCode>npm run dev</AppCode> inside{" "}
            <span className="font-medium">{adventureStudio.sourcePath}</span>. It serves the studio on
            port 5199.
          </AppStep>
          <AppStep title="2. Come back here.">
            This page connects to <AppCode>http://localhost:5199</AppCode> and loads the studio you
            are editing — no build or copy step.
          </AppStep>
          <AppStep title="3. For a production build,">
            run <AppCode>npm run build</AppCode> and <AppCode>npm run preview</AppCode> in the same
            folder; the connection address stays the same.
          </AppStep>
        </>
      }
    />
  );
}
