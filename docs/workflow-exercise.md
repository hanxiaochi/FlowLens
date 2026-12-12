# Discover a missing rule by walking through a delivery

A purchasing team orders ten tablets. Six arrive today. The team wants to close today's inspection without losing track of the other four. Which record should stay open?

[Open the exercise](https://hanxiaochi.github.io/FlowLens/?trial=procurement&lang=en) · [Watch a related Word inspection example](https://hanxiaochi.github.io/FlowLens/inspection-en.mp4)

## Try the current rule

1. Select **Start purchase request**, **Fill example** and **Submit**. The browser now simulates the budget owner.
2. Enter “Within budget” in **Budget decision** and approve. Select **Record delivery**. Check which two values carried over.
3. Enter 6 for **Quantity received**. Submit, add “Four outstanding” in **Inspection notes**, then approve.
4. Open **Source request** and select **Record delivery** again. The existing receipt reopens. The sample allows one receipt per request.

## Interview the process owner

Ask the receiver what happens if the supplier cancels the balance. Ask purchasing who can close an order early. Ask finance whether six items can be paid for while four remain outstanding.

Under **Home → Review open questions**, write down who decides, what evidence they need, and what happens to the open balance. Save the worksheet in this browser or download the notes.

## Turn the answer into a test

A possible requirement for discussion is that each delivery gets its own receipt. With ten ordered and six accepted, the order stays open with four outstanding. Accepting four more closes it. Reopening a saved receipt must never count the same six twice.

That requirement still needs a stakeholder decision. The exercise does not implement split deliveries or accounting. Roles are simulated locally. Use fictional data.
