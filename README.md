# BriefReady
Run with Node 22 using node server.js and open http://127.0.0.1:4188/. Run node test.js for regression checks.

For optional OpenAI review set OPENAI_API_KEY in a private .env file and run node --env-file=.env server.js. OPENAI_MODEL overrides gpt-4.1-mini. Only use with requests you may send to OpenAI. Keep the server local. Check all suggestions against their quotes. Local conflict detection covers payment reversals only.

