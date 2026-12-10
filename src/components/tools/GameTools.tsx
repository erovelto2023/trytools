"use client";

import { AppCode, AppFrame, AppStep } from "./AppFrame";
import { adventureStudio } from "@/lib/apps";

export function AdventureGameStudio() {
  return (
    <AppFrame
      app={adventureStudio}
      steps={
        <>
          <AppStep title="1. The studio runs on this site.">
            This site serves the studio build at <AppCode>/studio</AppCode>, so no other server has to
            be running.
          </AppStep>
          <AppStep title="2. To edit the studio,">
            run <AppCode>npm run dev</AppCode> inside{" "}
            <span className="font-medium">{adventureStudio.sourcePath}</span>, set{" "}
            <AppCode>NEXT_PUBLIC_STUDIO_URL=http://localhost:5199</AppCode>, and reload this page.
          </AppStep>
          <AppStep title="3. To deploy,">
            run <AppCode>npm run build</AppCode>. It builds the studio and copies it into{" "}
            <AppCode>public/studio</AppCode>.
          </AppStep>
        </>
      }
    />
  );
}
