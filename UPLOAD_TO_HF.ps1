param(
    [Parameter(Mandatory = $false)]
    [string]$Token = $env:HF_TOKEN,
    [string]$Repo = "Mobile101le/ad-da-wad-dawa-media"
)

if (-not $Token) {
    $Token = Read-Host "Enter your Hugging Face write token (hf_...)"
}

$letPy = "C:\Users\STUDENT\Desktop\let\.venv\Scripts\python.exe"
$pyExe = if (Test-Path $letPy) { $letPy } else { "python" }

Write-Host "Using Python: $pyExe"
& $pyExe (Join-Path $PSScriptRoot "scripts\prepare_and_upload_hf.py") --upload --hf-repo $Repo --token $Token
