# Discover a missing rule by walking through a delivery

A purchasing team orders ten tablets. Six arrive today. The team wants to close today's inspection without losing track of the other four. Which record should stay open?

[Open the exercise](https://hanxiaochi.github.io/FlowLens/?trial=procurement&lang=en) · [Watch a related Word inspection example](https://hanxiaochi.github.io/FlowLens/inspection-en.mp4)

## Try the current rule

1. Select **Start purchase request**, **Fill example** and **Submit**. The browser now simulates the budget owner.
2. Enter “Within budget” in **Budget decision** and approve. Select **Record delivery**. Check which two values carried over.
3. Select **Fill delivery example** for DEL-1 and six tablets. Submit, add “Four outstanding” in **Inspection notes**, then approve.
4. Choose **Record next delivery → Fill delivery example**. Try five units or reuse DEL-1. Neither can be saved. Use DEL-2 and four units, then submit.
5. Enter a comment and **Return for changes**. The four in progress are included in the four remaining. Reopen **Source request → Resume delivery** to check that the same draft opens.
6. Resubmit and approve with inspection notes. Check that all ten are accepted. Open either receipt to review its own history.

Only one receipt can be in progress per request. Earlier records keep their original single-receipt rule. Use **Earlier worksheet** on the home page for previous notes. The exercise does not post inventory, issue payments or close a short shipment.

## Interview the process owner

Ask the receiver what happens if the supplier cancels the balance. Ask purchasing who can close an order early. Ask finance whether six items can be paid for while four remain outstanding.

Under **Home → Review open questions**, write down who decides, what evidence they need, and what happens to the open balance. Save the worksheet in this browser or download the notes.

## Turn the answer into a test

A possible requirement for discussion is that each delivery gets its own receipt. With ten ordered and six accepted, the order stays open with four outstanding. Accepting four more closes it. Reopening a saved receipt must never count the same six twice.

That requirement still needs a stakeholder decision. The exercise does not implement split deliveries or accounting. Roles are simulated locally. Use fictional data.


## Run a review meeting

Open a request or an imported form and select **Workflow review**. Compare each role with its required fields and return path. If approval can proceed without a comment, ask the reviewer what evidence they need. Record a decision, owner and follow-up date. **Save meeting notes** stores the notes locally for that template. **Download review** includes your current notes in a text file. A version change prompts a recheck. Notes do not change the workflow or constitute sign-off. Full workspace backups include meeting notes, so check them before sharing.

## Trace a copied value

On the receipt, expand **Where did these values come from?**. Check the request revision, request ID and original item description. Change the description to “6 tablets” and save the draft. Reopen the panel to compare the saved wording with the original value. Unsaved edits are excluded.

The [Chinese studio](cross-form-review.md) also lets you review relationships between templates. A matching name can suggest a connection, but an attachment reference alone does not establish an approval order. Field transfers require an explicit choice. Download the review before saving if you need the discussion notes.

## Select a subset of a large Word pack

The Chinese studio previews templates before saving. Choose **新建应用与项目** to create a separate application and pilot project. Filter by filename or enter comma-separated form codes. Expand **关联线索** to select a suggested pair, then use **只看已选** to check everything selected across filters. Closing the preview discards the import. Saving the templates does not create a dependency between them.

Applications share browser storage. A full workspace backup includes other applications. Review the export before sharing.
