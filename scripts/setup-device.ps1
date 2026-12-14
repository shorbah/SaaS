# Master Foundation v7.0.0 - All-in-One Device Setup Script
# Configures git hooks, syncs global agent skills, sets harmonized ~/.gemini/GEMINI.md rules,
# configures outside-repo ~/.mf/profile, sets up Ed25519 signing key, and runs full verification.

[CmdletBinding()]
param (
    [string]$SignerId = "",
    [string]$SignerName = "",
    [ValidateSet("production-strict", "solo-fast")]
    [string]$Profile = "",
    [switch]$SkipKey,
    [switch]$NoPassphrase,
    [switch]$Force
)

$ErrorActionPreference = "Stop"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "Master Foundation v7.0.0 - Device Setup & Verification" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

$repoRoot = (Resolve-Path "$PSScriptRoot\..").Path
Set-Location $repoRoot

# 1. Check Node.js
Write-Host "`n[1/6] Checking Node.js environment..." -ForegroundColor Yellow
try {
    $nodeVer = & node -v
    Write-Host "  -> Node.js detected: $nodeVer" -ForegroundColor Green
} catch {
    Write-Error "Node.js is required but not found in PATH. Please install Node.js (v18+) first."
    exit 1
}

# 2. Configure Git Hooks
Write-Host "`n[2/6] Configuring Git hooks..." -ForegroundColor Yellow
try {
    & git config core.hooksPath .githooks
    Write-Host "  -> Git hooks path set to: .githooks" -ForegroundColor Green
} catch {
    Write-Warning "Failed to set git config core.hooksPath. Ensure this is a git repository."
}

# 3. Synchronize Skills Globally (RemoteSigned — no Bypass)
Write-Host "`n[3/6] Synchronizing Master Foundation & frontend-design skills..." -ForegroundColor Yellow
$syncScript = Join-Path $repoRoot "scripts\sync-skills.ps1"
if (Test-Path $syncScript) {
    & powershell -ExecutionPolicy RemoteSigned -File $syncScript
    if ($LASTEXITCODE -ne 0) {
        Write-Error "sync-skills.ps1 failed!"
        exit 1
    }
} else {
    Write-Warning "sync-skills.ps1 not found, skipping global skill sync."
}

# 4. Configure outside-repo user profile (~/.mf/profile) if requested
Write-Host "`n[4/6] Checking user-level profile (~/.mf/profile)..." -ForegroundColor Yellow
$userMfDir = Join-Path $env:USERPROFILE ".mf"
$userProfileFile = Join-Path $userMfDir "profile"
if (-not [string]::IsNullOrWhiteSpace($Profile)) {
    if (-not (Test-Path $userMfDir)) {
        New-Item -ItemType Directory -Path $userMfDir -Force | Out-Null
    }
    Set-Content -Path $userProfileFile -Value $Profile -Encoding UTF8
    Write-Host "  -> Set user-level MF_PROFILE to: $Profile ($userProfileFile)" -ForegroundColor Green
} elseif (Test-Path $userProfileFile) {
    $curProf = (Get-Content -Path $userProfileFile -TotalCount 1).Trim()
    Write-Host "  -> Existing ~/.mf/profile detected: $curProf" -ForegroundColor Green
} else {
    Write-Host "  -> No ~/.mf/profile set (safe default: production-strict)." -ForegroundColor Gray
}

# 5. Update ~/.gemini/GEMINI.md Review Gate Rule (generalized regex + MF_PROFILE harmonized)
Write-Host "`n[5/6] Checking user-global rules (~/.gemini/GEMINI.md)..." -ForegroundColor Yellow
$userGeminiDir = Join-Path $env:USERPROFILE ".gemini"
$userGeminiFile = Join-Path $userGeminiDir "GEMINI.md"

$ruleHeader = "# بوابة المراجعة (Master Foundation v7.0.0)"
$ruleText = @"

$ruleHeader
قبل أي تنفيذ (تعديل أو حذف ملفات، أو أمر يغيّر شيئاً، أو تثبيت، أو نشر):
1. اقرأ مهارة master-foundation الآن. لا تعتمد على الذاكرة. وهي الأولى دائماً قبل أي مهارة أخرى.
2. بوابات التنفيذ حسب MF_PROFILE (المقروء من ~/.mf/profile أو env:MF_PROFILE، الافتراضي production-strict):
   - مهام L2 الحساس (مصادقة، RLS، ترحيلات، دفع، أسرار، اعتماديات، CI) ومهام L3 تنتظر الموافقة الصريحة دائماً (عرض الفرق/SQL في الشات لـ L2 الحساس؛ واعتماد مشفر APPROVAL.json عبر Plannotator RTL لـ L3).
   - مهام L0/L1 غير الحساسة على فرع عمل: تُنفّذ مباشرة مع التحقق في solo-fast، وتعرض خطة مقتضبة وتنتظر كلمة "نفّذ" في production-strict.
3. العمليات الخارجية (نشر، ترحيل سحابي، دمج PR، فواتير) تتطلب تفويضاً تشغيلياً مستقلاً (Operational Approval) في جميع الأوضاع.
"@

if (-not (Test-Path $userGeminiDir)) {
    New-Item -ItemType Directory -Path $userGeminiDir -Force | Out-Null
}

if (-not (Test-Path $userGeminiFile)) {
    Set-Content -Path $userGeminiFile -Value $ruleText.TrimStart() -Encoding UTF8
    Write-Host "  -> Created ~/.gemini/GEMINI.md with Master Foundation v7.0.0 rules." -ForegroundColor Green
} else {
    $existing = Get-Content -Path $userGeminiFile -Raw -Encoding UTF8
    if ($existing -match "# بوابة المراجعة \(Master Foundation[^\)]*\)") {
        $updated = [regex]::Replace($existing, "(?s)\r?\n?# بوابة المراجعة \(Master Foundation[^\)]*\).*?(?=(\Z|\r?\n#[^#]))", $ruleText)
        Set-Content -Path $userGeminiFile -Value $updated -Encoding UTF8
        Write-Host "  -> Updated ~/.gemini/GEMINI.md to Master Foundation v7.0.0." -ForegroundColor Green
    } else {
        Add-Content -Path $userGeminiFile -Value $ruleText -Encoding UTF8
        Write-Host "  -> Appended Master Foundation v7.0.0 rule to ~/.gemini/GEMINI.md." -ForegroundColor Green
    }
}

# 6. Device Cryptographic Signing Key Setup
Write-Host "`n[6/6] Checking Device Cryptographic Signing Key (Ed25519)..." -ForegroundColor Yellow
$privKeyPath = Join-Path $env:USERPROFILE ".mf\id_ed25519"

if (-not $SkipKey) {
    if ((Test-Path $privKeyPath) -and (-not $Force)) {
        Write-Host "  -> Existing private key found at: $privKeyPath" -ForegroundColor Green
    } else {
        Write-Host "`n  -----------------------------------------------------------" -ForegroundColor Cyan
        Write-Host "  Device Cryptographic Signer Setup (Ed25519)" -ForegroundColor Cyan
        Write-Host "  Master Foundation v7.0.0 uses Ed25519 signatures to" -ForegroundColor Cyan
        Write-Host "  authorize architectural plans (L3) and prevent drift." -ForegroundColor Cyan
        Write-Host "  -----------------------------------------------------------" -ForegroundColor Cyan

        if ([string]::IsNullOrWhiteSpace($SignerId)) {
            try {
                $gitUser = (& git config user.name).Trim().ToLower() -replace '[^a-z0-9_-]', '_'
            } catch {
                $gitUser = "developer"
            }
            $hostname = $env:COMPUTERNAME.ToLower() -replace '[^a-z0-9_-]', '_'
            $defaultId = "${gitUser}_${hostname}"

            $inputSigner = Read-Host "  Enter an identifier for this device (Press Enter for '$defaultId')"
            if ([string]::IsNullOrWhiteSpace($inputSigner)) {
                $SignerId = $defaultId
            } else {
                $SignerId = $inputSigner.Trim().ToLower() -replace '[^a-z0-9_-]', '_'
            }
        }

        if ([string]::IsNullOrWhiteSpace($SignerName)) {
            $SignerName = "$SignerId ($($env:COMPUTERNAME))"
        }

        Write-Host "  -> Generating local key pair for signer: '$SignerId'..." -ForegroundColor Yellow
        $genArgs = @("scripts/check-approval.mjs", "--generate-key", "--id", $SignerId, "--name", $SignerName)
        if ($NoPassphrase) { $genArgs += "--no-passphrase" }
        if ($Force) { $genArgs += "--force" }
        & node $genArgs
        if ($LASTEXITCODE -ne 0) {
            Write-Error "Failed to generate signing key."
            exit 1
        }
        Write-Host "  -> Public key registered in .mf/allowed_signers.json" -ForegroundColor Green
    }
} else {
    Write-Host "  -> Key generation skipped (-SkipKey specified)." -ForegroundColor Gray
}

# 7. Run Full Verification Suite + Local-only ~/.gemini Parity
Write-Host "`n[VERIFY] Running full Master Foundation v7.0.0 verification suite..." -ForegroundColor Yellow
foreach ($cmd in @(
    @("scripts/test-check-approval.mjs"),
    @("scripts/test-hooks.mjs"),
    @("scripts/skill-lint.mjs"),
    @("scripts/generate-bundle.mjs", "--check-rules")
)) {
    Write-Host "  -> node $($cmd -join ' ')" -ForegroundColor Gray
    & node $cmd
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Verification failed on: node $($cmd -join ' ')"
        exit 1
    }
}

# Local-only SHA-256 parity check between .agents/skills/master-foundation and ~/.gemini/config/skills/master-foundation
$srcSkill = Join-Path $repoRoot ".agents\skills\master-foundation"
$globalGeminiSkill = "$env:USERPROFILE\.gemini\config\skills\master-foundation"
if (Test-Path $globalGeminiSkill) {
    $srcFiles = Get-ChildItem -Path $srcSkill -Recurse -File
    foreach ($f in $srcFiles) {
        $rel = $f.FullName.Substring($srcSkill.Length).TrimStart('\', '/')
        $dst = Join-Path $globalGeminiSkill $rel
        if (-not (Test-Path $dst)) {
            Write-Error "Local ~/.gemini parity failed: missing $rel"
            exit 1
        }
        if ((Get-FileHash $f.FullName -Algorithm SHA256).Hash -ne (Get-FileHash $dst -Algorithm SHA256).Hash) {
            Write-Error "Local ~/.gemini parity failed: hash mismatch on $rel"
            exit 1
        }
    }
    Write-Host "  -> Local ~/.gemini SHA-256 parity OK ($($srcFiles.Count) files)." -ForegroundColor Green
}

Write-Host "`n==========================================================" -ForegroundColor Green
Write-Host "SUCCESS: Device is 100% configured for Master Foundation v7.0.0!" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green
