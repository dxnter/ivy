---
"@dxnter/ui": minor
---

Add `CommentThread`, comments on one record by several people with a reply field at the foot. Cmd or Ctrl and Enter send a reply, and typing "@" lists the people who can be mentioned. The reader's own comments have a menu to edit them or delete them after confirming, and a resolved thread folds into one line that opens. Each comment's time is an ISO instant with its offset, exported as the `IsoInstant` type, and reads as elapsed time such as "2h ago" under a week old.
