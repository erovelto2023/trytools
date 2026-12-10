"use client";

import { AppCode, AppFrame, AppStep } from "./AppFrame";
import { weddingPlanner } from "@/lib/apps";

export function WeddingPlanner() {
  return (
    <AppFrame
      app={weddingPlanner}
      steps={
        <>
          <AppStep title="1. Start the planner.">
            Run <AppCode>npm run wedding</AppCode> in this project. It answers on{" "}
            <AppCode>http://127.0.0.1:3200</AppCode>, next to this site and the studio.
          </AppStep>
          <AppStep title="2. Give it a database and a login.">
            It keeps its data in MongoDB, so <AppCode>MONGODB_URI</AppCode> must point at a
            running database in <AppCode>{weddingPlanner.sourcePath}/.env.local</AppCode>. The
            planner has its own accounts; the demo account is{" "}
            <AppCode>admin</AppCode> / <AppCode>password</AppCode>.
          </AppStep>
          <AppStep title="3. Come back here.">
            Press <span className="font-medium">Retry connection</span> and the planner loads in
            this page, sign-in and all. The planner has no link back to this site; use{" "}
            <span className="font-medium">Open full screen</span> when you want the whole window.
          </AppStep>
        </>
      }
    />
  );
}
