# BriefReady
Run npm ci with Node 22, then start the app using node server.js and open http://127.0.0.1:4188/. Run node test.js for regression checks.

Optional Gemini review uses gemini-3.1-flash-lite. Store GEMINI_API_KEY in the private .env file and restart the server. Keep billing unlinked for free-tier testing. Free-tier data may be used for product improvement. Use only synthetic or public examples. Local review sends no requests. For Windows certificate chain errors use node --use-system-ca server.js on a supported Node release.

Run node ai-test.js for offline checks. Explicitly running node --use-system-ca --env-file=.env ai-test.js --live sends seven synthetic requests. The final run passed payment, deadline, photo ownership and login contradictions, incomplete scope, tentative booking and an injected checkout instruction. Results cover the combined AI and local checks. Verify the quotes manually. Conflicting dates or owners may describe separate milestones. The rules cannot detect every conflict.


## Project history

Use + New brief for a separate client request. Projects lists recent drafts and reviews by last edit. Selecting a project restores its decisions, draft answers, tasks and tab. Editing a reviewed source resets its findings, so start a new brief to keep both versions.

Autosave uses localStorage on the current origin. Use the same browser profile, hostname and port to resume. Other users of that profile can read the projects. Clearing site data or ending private browsing can erase them. Copy important work separately. If storage is unavailable, the save indicator warns you.


## Client PDF
Name the project, verify decisions, update delivery progress, then select Download PDF. The browser loads pdfmake and embedded Roboto from the local server on demand. Check the exported scope before sharing. Unconfirmed drafts and raw source messages are omitted, but wording used in decisions is shared.
