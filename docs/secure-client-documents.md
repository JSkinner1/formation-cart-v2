# Secure customer document delivery — development only

The existing Wix site remains the storefront; Wix identity, CMS and private Media Manager remain the authoritative backend. Vercel supplies the staff upload page and customer document portal. No separate account or storage provider.

## Implemented in this branch
- Staff upload at /admin/documents uses the existing filing-admin member-ID allowlist and confirmed submitted application; ownership is rechecked against the existing one-application-per-member record.
- Customer /documents page uses verified Wix member session and matching application and business IDs; no raw Media Manager IDs or permanent URLs in listing. Access to each PDF rechecks ownership, customerVisible, ACTIVE and private READY descriptor before issuing a two-minute signed Wix URL (view/download).
- Initial PDFs limited to 3 MiB for server-mediated upload; signature and MIME checks are not malware scanning. Private by default, customer visibility explicitly selected. A failed assignment may leave a private orphan file; do not retry blindly.
- No changes to production site, checkout, Wix navigation, or existing CMS permissions.

## Provisioning gates (not done)
Create Wix CMS collection customerBusinessDocuments with display field title and TEXT fields memberId, applicationId, businessId, fileId, title, category, status, createdBy, uploadedBy; BOOLEAN customerVisible; DATETIME uploadedAt. All read/insert/update/remove CMS_EDITOR only, no member/visitor grants. Verify permissions and index memberId/applicationId as needed. Existing CMS service key must be permitted to access this collection. Add separate server-only WIX_DOCUMENTS_API_KEY limited to the target site with Media Manager manage/read/download permissions. Reuse existing WIX_CMS_LOCKED and FORM_FLOW_FILING_ADMIN_MEMBER_IDS. Set FORM_FLOW_DOCUMENTS_ENABLED=true ONLY in isolated test deployment after permissions and key verification, then test before production. Do not upload actual EIN documents to development.

## Release blockers
Test with synthetic PDFs and two separate members plus staff: unauthorized staff access; direct CMS query/write rejected; cross-business document ID rejected; internal-only document never listed or opened; raw private file URL rejected; signed URL expires; pending/deleted/public descriptor denied; upload invalid type/oversize rejected; account logout/expired session; failed uploads and orphan cleanup. Confirm Wix signed URL host, response schema and privacy behavior with actual test site. Add malware scanning or vetted-file operational control and explicit admin confirmation showing customer identity. Add management list/search, archive/replace, publication changes, audit events, notification delivery, and larger-file workflow. Validate notification contains no document link or private data; direct to sign-in. Signed URLs are bearer links until expiry; archive cannot revoke links already issued. Evaluate proxy serving if stronger revocation is needed. No production release until all gates pass.

## Official Wix references
- https://dev.wix.com/docs/api-reference/assets/media/media-manager/files/private-files
- https://dev.wix.com/docs/api-reference/assets/media/media-manager/files/generate-file-upload-url
- https://dev.wix.com/docs/api-reference/assets/media/media-manager/files/upload-api
- https://dev.wix.com/docs/api-reference/assets/media/media-manager/files/get-file-descriptor
- https://dev.wix.com/docs/api-reference/assets/media/media-manager/files/generate-file-download-url

## Scoped preview integration test
Preview deployments require FORM_FLOW_DOCUMENT_TEST_APPLICATION_IDS (comma-separated synthetic application IDs). All upload/list/view/publish/replace/archive operations are blocked outside the scope, even for authorized staff; notification document lookup returns nothing outside scope. Configure the existing synthetic record only. The feature stays disabled until a restricted media key is entered and the operator enables the preview flag. This is a scoped test against the existing CMS, not a separate Wix sandbox. Never upload real sensitive records. Do not remove the preview scope or activate production before real two-account and private-file verification.
