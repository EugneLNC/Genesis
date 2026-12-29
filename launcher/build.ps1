$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot
$bin = Join-Path (Resolve-Path -LiteralPath ..) 'Genesis.exe'
$compile = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
node.exe icon.mjs
if ($LASTEXITCODE) { exit $LASTEXITCODE }
& $compile /nologo /optimize+ /codepage:65001 /target:winexe /reference:System.Windows.Forms.dll /win32icon:island.ico "/out:$bin" Genesis.cs
exit $LASTEXITCODE
