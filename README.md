# BriefReady

[**Round 2 submission PDF**](./BriefReady-Round2-Submit.pdf)

[Open the live Render app](https://briefready-innovators.onrender.com/) · [Local review fallback](https://shayaanchitre-2277.github.io/BriefReady/)

Choose **Try example**. Compare the payment quotes, choose UPI for this demonstration, then check that three tasks and five questions remain. Use **Download PDF** to inspect the client handoff.

Render may take a minute to wake up. For Gemini, use a fresh synthetic request and open **Optional AI review**. Free-tier quota can run out. Browser history is separate on each host.

## How it works

The browser runs review.js for local checks. The optional Node endpoint in server.js validates Gemini quotes against the input. The reviewer makes the final decisions in app.js. export.js builds the client document with pdfmake. Run npm test for offline checks.

## Local setup
Run npm ci with Node 22, then start the app using node server.js and open http://127.0.0.1:4188/. Run node test.js for regression checks.

Optional Gemini review uses gemini-3.1-flash-lite. Store GEMINI_API_KEY in the private .env file and restart the server. Keep billing unlinked for free-tier testing. Free-tier data may be used for product improvement. Use only synthetic or public examples. Local review sends no requests. For Windows certificate chain errors use node --use-system-ca server.js on a supported Node release.

Run node ai-test.js for offline checks. Explicitly running node --use-system-ca --env-file=.env ai-test.js --live sends seven synthetic requests. The final run passed payment, deadline, photo ownership and login contradictions, incomplete scope, tentative booking and an injected checkout instruction. Results cover the combined AI and local checks. Verify the quotes manually. Conflicting dates or owners may describe separate milestones. The rules cannot detect every conflict.


## Project history

Use + New brief for a separate client request. Projects lists recent drafts and reviews by last edit. Selecting a project restores its decisions, draft answers, tasks and tab. Editing a reviewed request or running another review creates a revision. Reopen the previous version in Projects to recover decisions and checklist progress.

Autosave uses localStorage on the current origin. Use the same browser profile, hostname and port to resume. Other users of that profile can read the projects. Clearing site data or ending private browsing can erase them. Copy important work separately. If storage is unavailable, the save indicator warns you.


## Client PDF
Name the project, verify decisions, update delivery progress, then select Download PDF. The browser loads pdfmake and embedded Roboto from the local server on demand. Check the exported scope before sharing. Unconfirmed drafts and raw source messages are omitted, but wording used in decisions is shared.

## Final-round demo

Use Node 22 and npm ci. Run npm test for offline regression and HTTP fixture tests. Start with npm start. For a public Node host set PUBLIC_DEMO=true in the host environment before starting. The server uses the supplied PORT, hides Gemini, skips the private .env file and rejects review API calls. Deploy without keys. Use HTTPS for clipboard and project IDs. Browser storage is specific to each origin.

Try example, inspect the two payment quotes, select the client's preferred option, then open the checklist and mark a task complete. Show the remaining questions and export the client PDF. Edit the request and reopen the previous review from Projects to demonstrate recovery.

## Review limits

The server accepts up to six valid AI requests per rolling minute across each running instance. A restart resets this counter. A 429 response leaves browser review available. Projects are stored locally. Check the source passages flagged as uncaptured before sharing. For removals, choose the previous confirmed decision and Exclude from scope. Enter any retained work when replacing a combined task.

## Public demo regression tests

Run npm ci, then npx playwright install chromium and npm run test:demos. Each test starts in an isolated browser context. Both sites must be online. The tests exercise local review, saved revisions and PDF download without using Gemini.

[API reference and proposed business model](API.md)

Live room shares only the source message on Render. Use synthetic requests. Insights provides an opt-in Gemini scope risk audit for the current brief. Run `npm run benchmark` for the offline Assumption Firewall benchmark (add `-- --live --limit=5` with `.env` configured to compare live Gemini).
[Watch the recorded bakery walkthrough (WebM)](BriefReady-Walkthrough.webm)
