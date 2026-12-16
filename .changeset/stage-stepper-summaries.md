---
"@dxnter/ui": minor
---

`StageStepper` stages take a `summary`, one line of what was chosen such as "Team, 12 seats", shown in place of the description once the stage is done. `onStageEdit` puts an Edit button beside each stage that is done, named for its stage ("Edit Choose a plan"), to return to it; `editLabel` changes its text.

**Breaking:** a horizontal stepper now shows the current stage's `content` below the whole stepper; before, only a vertical stepper showed it. To migrate, remove `content` from the stages of a horizontal stepper that should show nothing under it.
