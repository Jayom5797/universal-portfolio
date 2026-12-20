# Prism · Auth email

| Item | Value |
|---|---|
| Sender | `Prism <jayom5797@gmail.com>`, verified SES identity (us-east-1) |
| SMTP | `email-smtp.us-east-1.amazonaws.com:587`, IAM user `universal-portfolio-ses-smtp` allowed only `ses:SendRawEmail` as that identity; credentials in Amplify BACKEND secrets `SES_SMTP_USERNAME` / `SES_SMTP_PASSWORD` (preview and production) |
| Templates | `email-templates/verification.html`, `resetPassword.html` (validated with `aws amplifygen3 templates validate`) |
| Preview | Sends through SES with the templates. Verification not required (keeps automated tests working) |
| Production | Verification required for every account; older accounts are asked on their next sign-in. Sent by Amplify's built-in sender (100 emails/day, plain design) until SES production access is granted |
| SES status | Sandbox; production access requested 20 Dec 2026, status PENDING |

## When SES production access is granted

1. Copy the `platform.customEmail.smtp` block from the root `backend.auth` in `amplify.jsonc` into `env.production.backend.auth`.
2. `aws amplifygen3 deploy -e production`.
3. Request a password reset for a real account and check the email.

Until then, SES in the sandbox can only deliver to verified addresses, so it must not send production sign-up email.

## Pages

`/signup` and `/signin` show "Check your inbox" with a resend button when the email is unverified · `/verified` (link target) · `/forgot` · `/reset?token=`.
