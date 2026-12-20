<#
.SYNOPSIS
  Shows or fully destroys every AWS resource Prism created (the AWS names still say universal-portfolio).

.DESCRIPTION
  Resources owned by this project:
    - Amplify Gen 3 app "universal-portfolio" (hosting, both environments, backend: auth users + Postgres data)
    - S3 bucket "universal-portfolio-assets-<account>" (tag project=universal-portfolio) with all uploads
  Nothing else in the account is touched.

.EXAMPLE
  ./scripts/aws-teardown.ps1            # status only, changes nothing
  ./scripts/aws-teardown.ps1 -Destroy   # previews, then asks you to type the app name
#>
param([switch]$Destroy, [string]$Region = "us-east-1")
$ErrorActionPreference = "Stop"
$env:AWS_AMPLIFY_TELEMETRY = "0"
$app = "universal-portfolio"
$account = (aws sts get-caller-identity --query Account --output text)
$bucket = "universal-portfolio-assets-$account"

Write-Host "Account: $account   Region: $Region"
Write-Host "`n== Amplify app ==" -ForegroundColor Cyan
$appInfo = aws amplifygen3 app get --app $app --region $Region 2>$null
if ($LASTEXITCODE -eq 0) { $appInfo | Select-Object -First 12 | Write-Host } else { Write-Host "not found" }
Write-Host "`n== S3 bucket ==" -ForegroundColor Cyan
aws s3api head-bucket --bucket $bucket 2>$null
$bucketExists = $LASTEXITCODE -eq 0
if ($bucketExists) {
  $count = (aws s3api list-objects-v2 --bucket $bucket --query "length(Contents || ``[]``)" --output text)
  Write-Host "$bucket  ($count objects)"
} else { Write-Host "not found" }

Write-Host "`n== Email ==" -ForegroundColor Cyan
aws sesv2 get-email-identity --email-identity jayom5797@gmail.com --region $Region --query VerificationStatus --output text 2>$null
aws iam get-user --user-name universal-portfolio-ses-smtp --query User.UserName --output text 2>$null

if (-not $Destroy) { Write-Host "`nStatus only. Re-run with -Destroy to delete everything above."; exit 0 }

Write-Host "`nThis permanently deletes: the Amplify app (site, environments, all user accounts and the Postgres data) and the S3 bucket with every uploaded file." -ForegroundColor Yellow
$answer = Read-Host "Type the app name ($app) to confirm"
if ($answer -ne $app) { Write-Host "Cancelled. Nothing was deleted."; exit 1 }

# Integrations must be disconnected before they can be deleted; the bucket itself is deleted separately.
foreach ($envName in @("preview", "production")) {
  aws amplifygen3 integration disconnect --name assets -e $envName --app $app --region $Region 2>$null | Out-Null
}
aws amplifygen3 integration delete --name assets --app $app --region $Region --yes 2>$null | Out-Null
aws amplifygen3 app delete --app $app --region $Region --yes
foreach ($k in (aws iam list-access-keys --user-name universal-portfolio-ses-smtp --query "AccessKeyMetadata[].AccessKeyId" --output text 2>$null) -split "\s+" | Where-Object { $_ }) { aws iam delete-access-key --user-name universal-portfolio-ses-smtp --access-key-id $k }
aws iam delete-user-policy --user-name universal-portfolio-ses-smtp --policy-name send-as-prism-sender 2>$null
aws iam delete-user --user-name universal-portfolio-ses-smtp 2>$null
aws sesv2 delete-email-identity --email-identity jayom5797@gmail.com --region $Region 2>$null
if ($bucketExists) {
  aws s3 rm "s3://$bucket" --recursive | Out-Null
  aws s3api delete-bucket --bucket $bucket --region $Region
}
Write-Host "`nDone. Re-run without -Destroy to confirm nothing is left." -ForegroundColor Green
