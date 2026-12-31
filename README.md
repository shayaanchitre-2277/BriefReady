# BriefReady
Run npm ci with Node 22, then start the app using node server.js and open http://127.0.0.1:4188/. Run node test.js for regression checks.

For optional OpenAI review set OPENAI_API_KEY in a private .env file and run node --env-file=.env server.js. OPENAI_MODEL overrides gpt-4.1-mini. Only use with requests you may send to OpenAI. Keep the server local. Check all suggestions against their quotes. Local conflict detection covers payment reversals only.


## Project history

Use + New brief for a separate client request. Projects lists recent drafts and reviews by last edit. Selecting a project restores its decisions, draft answers, tasks and tab. Editing a reviewed source resets its findings, so start a new brief to keep both versions.

Autosave uses localStorage on the current origin. Use the same browser profile, hostname and port to resume. Other users of that profile can read the projects. Clearing site data or ending private browsing can erase them. Copy important work separately. If storage is unavailable, the save indicator warns you.


## Client PDF
Name the project, verify decisions, update delivery progress, then select Download PDF. The browser loads pdfmake and embedded Roboto from the local server on demand. Check the exported scope before sharing. Unconfirmed drafts and raw source messages are omitted, but wording used in decisions is shared.
