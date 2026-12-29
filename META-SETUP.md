# Publish Showra videos on Instagram and Facebook

## Post from your own account

Open [Showra sharing](https://jaymin2969.github.io/showra-web/publish.html#social). Use **Open Instagram** or **Open Facebook** to sign in on the service itself. Return to Showra, copy your edited caption and tap **Share file** on supported devices. Choose the app, verify the active profile, paste the caption and confirm there. If your device has no compatible share target, download the file and attach it manually. Showra does not receive your password or access to your account through these links.

## Schedule now without a developer app

1. In [Showra Publish](https://jaymin2969.github.io/showra-web/publish.html), choose the finished video, enter the product details and select Instagram or Facebook. Preview and edit the captions.
2. Under **Instagram & Facebook**, download the original and copy the caption. If the original is already on your phone, use that file.
3. Open [Meta Business Suite](https://business.facebook.com/latest/home) or its mobile app. Sign in to the business, select the Facebook Page and link its Instagram professional account if needed.
4. Create a Reel, choose the destinations, attach the saved file, paste the caption and review the previews, music rights and AI disclosures for each account. Use separate drafts if the accounts need different captions.
5. Select **Publish** or choose **Schedule**, check the date, time and time zone, and confirm. Check the scheduled item in Planner for each destination. Edit or cancel there. Once Meta accepts the schedule you can turn off your computer.

Opening Business Suite transfers no files or captions. A Showra calendar reminder only alerts you. Account eligibility, available formats and scheduling windows depend on Meta. No paid ad or server subscription is required for this workflow.

## Owner setup for direct posting

The GitHub Pages release has direct posting switched off. These steps are for the site owner. Sellers will sign in individually after approval. They do not need their own developer apps.

1. Sign in to [Meta for Developers](https://developers.facebook.com/apps/) and complete developer registration. Choose **Create App**, name it Showra, supply your support email and select the business use cases for managing Facebook Page content and publishing Instagram content with Facebook Login. Associate your business portfolio if requested. Keep development access restricted to app roles during testing.
2. Add the Website platform with site URL `https://jaymin2969.github.io/showra-web/`. Use `jaymin2969.github.io` for the app domain. Enable the JavaScript SDK login option and allow the HTTPS origin `https://jaymin2969.github.io` in its allowed domains. All Pages projects on that host share an origin. Enable this only if you trust the other sites there. If Meta requires domain verification you cannot complete, keep direct posting off.
3. Review [privacy](https://jaymin2969.github.io/showra-web/privacy.html) and [deletion instructions](https://jaymin2969.github.io/showra-web/privacy.html#delete) for your business and use their public URLs in App Settings. Complete the contact, icon, category and any additional compliance fields Meta requests.
4. Configure [Facebook Login for Business](https://developers.facebook.com/docs/facebook-login/facebook-login-for-business/) for user access tokens. Request only the permissions used here — `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic` and `instagram_content_publish`. Test with a Page where the tester has content creation access and an Instagram Business or Creator account linked to that Page. Personal profiles are unsupported.
5. Put the public numeric App ID inside the empty quotes of `APP_ID` in [meta-client.js](./meta-client.js). Set `CONFIG_ID` to the public Login configuration ID if required. Mirror this file in the source project's web directory. **Never put an App Secret, access token or password in a repository, issue, URL or chat.** If the configuration requires server-side code exchange, keep this integration disabled.
6. Deploy the file through Pages and open Publish in a regular browser. Tap Connect, grant the test accounts, preview drafts and check the exact Page, Instagram handle, video, caption and local time. Confirm only with content you intend to publish. Keep the tab open through upload and processing.
7. Before inviting sellers, test with authorized test assets on iPhone Safari and Android Chrome. Check an immediate Instagram Reel, a Facebook Reel and a Facebook Reel scheduled an hour ahead. Confirm in Meta, close the browser, then verify delivery from another device after the scheduled time. Also test canceling in Planner, declining login and revoking access. If the browser blocks cross-origin uploads, use Business Suite. Do not disable browser protections or send tokens through a public proxy.
8. Submit the applicable permissions for [App Review](https://developers.facebook.com/docs/app-review/), including reviewer instructions and recordings of the permission flows. Complete any required business verification, advanced access and data handling checks before going live. An App ID alone cannot grant public access.

## Limits and troubleshooting

- Direct mode currently targets portrait MP4 files of 3–60 seconds, up to 100 MB, with captions of 1–2,200 characters. Meta can impose stricter codec, account and publishing limits.
- [Facebook Page Reels](https://developers.facebook.com/docs/graph-api/reference/page/video_reels/) can request immediate submission or Meta scheduling. Showra offers 15 minutes to 7 days ahead. Check the returned video ID in Meta. Processing can still fail.
- [Instagram Reels](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/content-publishing/) require a separate publish call after processing. Showra checks for up to five minutes. For future Instagram delivery use Business Suite. GitHub Pages has no background worker to call Meta later.
- The browser uses Meta's SDK and direct uploads. Live login, upload compatibility and delivery are unverified until the owner tests with a configured app. If the result is uncertain, check Meta before uploading again. There is no automatic retry or persistent duplicate protection.
- Disconnect clears Showra's in-memory connection. To revoke permissions or remove posts, follow the [deletion instructions](https://jaymin2969.github.io/showra-web/privacy.html#delete).
