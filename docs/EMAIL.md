# Prism · Auth email

| Item | Value |
|---|---|
| Sender | `Prism <jayom5797@gmail.com>` through Gmail SMTP (`smtp.gmail.com:587`) with a Google app password |
| Secrets | Amplify BACKEND secrets `GMAIL_SMTP_USERNAME` and `GMAIL_SMTP_PASSWORD` in preview and production |
| Templates | `email-templates/verification.html`, `resetPassword.html`; logo served from `/email/prism-mark.png` |
| Production | Email verification required; older accounts are asked on their next sign-in |
| Preview | Same sender and templates; verification not required, so automated tests keep working |
| Why not SES | SES production access was refused on 20 Dec 2026 for a gmail.com sender. With a domain of our own, SES can replace Gmail by changing the `smtp` block |

Gmail limits how many messages a personal account sends per day (Google's limit, not checked here); fine for a hackathon, not for launch.

Pages: `/signup` and `/signin` show "Check your inbox" with a resend button while unverified · `/verified` · `/forgot` · `/reset?token=`.
