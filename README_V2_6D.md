# QuickLaunch assisted setup

This package contains a profile importer and a manual launch checklist in Store Settings for Pro merchant owners. It reuses the existing settings form and save function. No SQL migration, Edge Function, billing or payment settings changes.

## Installation

Extract into the root of storvo-swift-shop-recovered. The StoreSettings replacement is based on the V2.5 merged source (ef9b090); if you have made other edits to StoreSettings.tsx after that commit, preserve those edits and merge the QuickLaunch additions rather than replacing the file blindly.

Run npm run build, then npm run dev.

## Safe test

In Wigs by Layla Settings, find Storvo QuickLaunch • Assisted setup. Open Import business profile and paste:

```text
Business name: QuickLaunch Demo (do not save)
Description: Temporary profile preview
Instagram: @example
Brand colour: #663399
```

Click Review profile. Current and proposed fields appear side by side in each row, editable and selectable. Deselect the business name, click Fill settings, and inspect Store Settings. The existing name should remain unchanged, while the description, Instagram and colour fields are filled locally. No database save happens at this step. Refresh the page WITHOUT saving to discard the draft. Verify original settings remain. Test the checklist manually, then uncheck the test marks.

For a real merchant, paste only merchant-approved public details. Use the original logo upload and CSV catalogue import, review details and images via the existing editors, then explicitly Save Settings. For an existing live site, Save Settings publishes the profile changes immediately. The checklist is independent, manually marked and local to the current browser; it does not save changes or certify readiness.

examples/oiza-profile-review.txt transcribes the supplied public Oiza Cocktails profile screenshot. Confirm accuracy and permission to publish with the merchant. Do not apply it to Wigs by Layla or another store. No phone number or Facebook link was supplied, so these are omitted. The CSV catalogue review is in V2.6C.

Digital product delivery remains a launch blocker until securely implemented. Do not publish digital files or enable automated payments before the respective functionality is verified.

Parser tests: node --experimental-strip-types --test tests/quicklaunch-profile.test.mjs (Node 22.6+).
