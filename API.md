# BriefReady API and operating limits

Render only. Pages provides local review without a server. Send JSON with Content-Type: application/json. Do not send confidential client details. Free Gemini inputs may be used for product improvement.

## POST /review

Example synthetic request (consumes one Gemini request):

    curl -X POST https://briefready-innovators.onrender.com/review -H "Content-Type: application/json" -d '{"text":"Build a website."}'

Response: array of findings. Example entry:

    {"field":"Deliverable","status":"Confirmed","quote":"Build a website.","value":"Build a website.","excluded":false}

Missing findings may have only field and status. Unclear conflicts can include question and choices (source findings). Check every quote. Maximum 8000 characters and 40000 encoded JSON characters. Anonymous demo available. Signed-in requests can send Authorization: Bearer <Firebase ID token>. Three attempts per signed-in account per minute, six overall per instance including anonymous calls. Anonymous calls share the global allowance. Restart resets counters.

400 invalid text; 401 invalid supplied credentials; 404 unavailable route or wrong method/content type; 413 large request; 429 quota (honour Retry-After if included); 502 upstream or validation failure; 503 missing key. Use local rules when unavailable.

## POST /room

Create with {"op":"create","text":"Build a website."} and share the returned id only with trusted collaborators. Use {"op":"read","id":"..."} to receive text, version, comments and until (Unix milliseconds). For publish include text and the last numeric version. For comment include comment (400 characters maximum). HTTP 409 means a stale edit. HTTP 404 means missing or expired. 75 rooms per process, 40 comments each. Content stays temporarily in server memory. Anyone holding the link can read or edit. No durable sharing or authenticated team permissions. Polling runs every five seconds while visible. Review imports become a new project and may sync if signed in.

## Configuration and security

GET /cloud-config provides the Firebase web key on configured Render deployments. Firebase Auth and firestore.rules protect snapshots. Use a separate browser profile on a shared computer. Local data is visible after logout. No API keys belong in a room. To rotate Gemini manually, create a replacement in the same unbilled project, update GEMINI_API_KEY in Render, deploy, test a synthetic request, then revoke the old key. Never commit secret keys.

## Business model hypothesis

Keep the single-user workflow free. Test willingness to pay for retained team history, approval records and shared templates at INR 299 per workspace per month. Validate with freelancer interviews before building billing. This is a proposal only. No checkout, paid subscription or unlimited AI entitlement exists.

## Persistent workspaces (optional, Render only)

Publish firestore.rules in BriefReady before testing. The private users subtree is unchanged.
Sign in, choose Projects > Team workspaces. Create a space and keep its ID. The owner enters the other person's exact authenticated UID and chooses viewer or editor. Share the workspace ID privately. After signing in the collaborator enters that ID and selects Open. Listing all spaces is forbidden. Refresh manually; access removal takes effect on subsequent requests and cannot remove copies already seen. Editors can rewrite the entire shared document, including comments, so grant edit access only to trusted people. Data is stored in a single bounded document per workspace. Revisions use Firestore updateTime preconditions. A merge handles distinct line edits; overlapping edits need review. Review a copy creates a new project. Automatic private backups and named shared workspaces are separate.

Shared device mode is opt-in before sign-in. New account drafts stay in memory until synced. Refresh or token expiry can lose unsynced work. Existing guest data and old local copies remain on disk. Use an isolated browser profile for confidential information.

For scheduled key selection supply GEMINI_NEXT_KEY and GEMINI_ROTATE_AT (ISO 8601 UTC) alongside GEMINI_API_KEY. Use only keys from the same unbilled project. A server restart or redeploy is required to load environment changes. No retries across keys, automatic key creation or revocation. After validation manually retire the old key and promote the replacement. Quota exhaustion should lead to local review.
